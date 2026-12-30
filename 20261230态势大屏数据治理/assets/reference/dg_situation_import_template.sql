-- ============================================================
--  态势大屏 · CSV 回写模板
--  库：dg_situation    表：situation_troop
--  用途：把 data/situation_troop_export.csv 的修改结果写回数据库
--
--  使用前提
--    1) 客户端：mysql --local-infile=1 ...
--    2) 服务端：SET GLOBAL local_infile = 1;（MySQL 8 默认关闭）
--    3) CSV 为 UTF-8 BOM、逗号分隔、含表头行
--
--  约定（务必遵守，否则会误删数据）
--    · id 有值          → 更新该行
--    · id 为空          → 新增
--    · data_status=删除 → 删除该 id 的行
--    · data_status 其他 → 忽略该列
-- ============================================================

SET NAMES utf8mb4;
USE `dg_situation`;

-- ------------------------------------------------------------
-- 0. 备份（强烈建议先跑）
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `situation_troop_bak`;
CREATE TABLE `situation_troop_bak` LIKE `situation_troop`;
INSERT INTO `situation_troop_bak` SELECT * FROM `situation_troop`;

-- ------------------------------------------------------------
-- 1. 建导入临时表（与主表同结构，多一列 data_status）
-- ------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS `tmp_troop_import`;
CREATE TEMPORARY TABLE `tmp_troop_import` LIKE `situation_troop`;
ALTER TABLE `tmp_troop_import`
  MODIFY COLUMN `id` BIGINT UNSIGNED NULL,
  ADD COLUMN `data_status` VARCHAR(16) DEFAULT NULL;

-- ------------------------------------------------------------
-- 2. 装载 CSV
--    把下面路径改成实际文件路径；Windows 下反斜杠要写成 \\
-- ------------------------------------------------------------
LOAD DATA LOCAL INFILE 'e:\\01、日常工作\\SME_MOM_Project\\技术部\\产品\\态势大屏Demo\\data\\situation_troop_export.csv'
INTO TABLE `tmp_troop_import`
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' ESCAPED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(`id`, `period`, `year`, `camp`, `forces`, `echelon`, `unit_name`, `unit_code`, `commander`,
 `commander_title`, `province`, `city`, `district`, `lng`, `lat`, `event_name`, `remark`,
 @source_id, @source_name, `data_status`)
SET `source_id` = NULLIF(@source_id, '');

-- 自检：导入行数应等于 CSV 行数减表头
SELECT '导入行数' AS chk, COUNT(*) AS rows_cnt FROM `tmp_troop_import`;

-- ------------------------------------------------------------
-- 3. 删除标记行（data_status=删除）
-- ------------------------------------------------------------
DELETE t FROM `situation_troop` t
JOIN `tmp_troop_import` i ON i.`id` = t.`id`
WHERE i.`data_status` = '删除';

-- ------------------------------------------------------------
-- 4. 更新已有行（id 有值且未被标记删除）
-- ------------------------------------------------------------
UPDATE `situation_troop` t
JOIN `tmp_troop_import` i ON i.`id` = t.`id`
SET t.`period`          = i.`period`,
    t.`year`            = i.`year`,
    t.`camp`            = i.`camp`,
    t.`forces`          = i.`forces`,
    t.`echelon`         = i.`echelon`,
    t.`unit_name`       = i.`unit_name`,
    t.`unit_code`       = NULLIF(i.`unit_code`, ''),
    t.`commander`       = NULLIF(i.`commander`, ''),
    t.`commander_title` = NULLIF(i.`commander_title`, ''),
    t.`province`        = i.`province`,
    t.`city`            = NULLIF(i.`city`, ''),
    t.`district`        = NULLIF(i.`district`, ''),
    t.`lng`             = i.`lng`,
    t.`lat`             = i.`lat`,
    t.`event_name`      = NULLIF(i.`event_name`, ''),
    t.`remark`          = NULLIF(i.`remark`, ''),
    t.`source_id`       = i.`source_id`
WHERE (i.`data_status` IS NULL OR i.`data_status` <> '删除');

-- ------------------------------------------------------------
-- 5. 插入新增行（id 为空或 0）
-- ------------------------------------------------------------
INSERT INTO `situation_troop`
(`period`, `year`, `camp`, `forces`, `echelon`, `unit_name`, `unit_code`, `commander`, `commander_title`,
 `province`, `city`, `district`, `lng`, `lat`, `event_name`, `remark`, `source_id`)
SELECT `period`, `year`, `camp`, `forces`, `echelon`, `unit_name`, NULLIF(`unit_code`, ''), NULLIF(`commander`, ''),
       NULLIF(`commander_title`, ''), `province`, NULLIF(`city`, ''), NULLIF(`district`, ''), `lng`, `lat`,
       NULLIF(`event_name`, ''), NULLIF(`remark`, ''), `source_id`
FROM `tmp_troop_import`
WHERE (`id` IS NULL OR `id` = 0)
  AND (`data_status` IS NULL OR `data_status` <> '删除');

-- ------------------------------------------------------------
-- 6. 结果核对
-- ------------------------------------------------------------
SELECT '回写后总行数' AS chk, COUNT(*) AS rows_cnt FROM `situation_troop`;

SELECT '数据来源构成' AS chk,
       CASE WHEN `remark` = '区县驻防（按上级驻地推算）' THEN '推算待核实' ELSE '原始/已核实' END AS data_status,
       COUNT(*) AS rows_cnt
FROM `situation_troop`
GROUP BY data_status;

-- 确认无误后再清理备份表，有问题可先回滚：
-- TRUNCATE TABLE situation_troop;
-- INSERT INTO situation_troop SELECT * FROM situation_troop_bak;
-- DROP TABLE situation_troop_bak;
