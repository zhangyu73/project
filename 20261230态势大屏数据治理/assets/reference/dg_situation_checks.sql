-- ============================================================
--  态势大屏 · 数据校验
--  库：dg_situation    表：situation_troop
--  用法：mysql -h 127.0.0.1 -P 13307 -u root -p dg_situation < sql/dg_situation_checks.sql
--  说明：每段检查都应返回 0 行（或只有注释里写明的「预期内」行），
--        有返回行说明该条规范被违反，按「处理建议」修正后再跑一遍。
-- ============================================================

SET NAMES utf8mb4;
USE `dg_situation`;

-- ------------------------------------------------------------
-- 1. 年份与时期不匹配（应为 0 行）
--    处理建议：把 year 调整到所属时期区间，或改正 period
-- ------------------------------------------------------------
SELECT '1.时期与年份不匹配' AS chk, period, year, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE (`period` = '大革命时期'   AND (`year` < 1924 OR `year` > 1927))
   OR (`period` = '长征时期'     AND (`year` < 1934 OR `year` > 1936))
   OR (`period` = '抗日战争时期' AND (`year` < 1937 OR `year` > 1945))
   OR (`period` = '解放战争时期' AND (`year` < 1945 OR `year` > 1949))
GROUP BY `period`, `year`;

-- ------------------------------------------------------------
-- 2. 时期取值非法（应为 0 行）
-- ------------------------------------------------------------
SELECT '2.时期取值非法' AS chk, period, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `period` NOT IN ('大革命时期', '长征时期', '抗日战争时期', '解放战争时期')
GROUP BY `period`;

-- ------------------------------------------------------------
-- 3. 阵营取值非法（应为 0 行）
--    合法值：共产党 / 国民党 / 地方军阀 / 日本 / 苏联 / 美国 / 英国 / 德国
-- ------------------------------------------------------------
SELECT '3.阵营取值非法' AS chk, camp, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `camp` NOT IN ('共产党', '国民党', '地方军阀', '日本', '苏联', '美国', '英国', '德国')
GROUP BY `camp`;

-- ------------------------------------------------------------
-- 4. 建制层级非法或为空（应为 0 行）
--    合法值：方面军 / 集团军 / 军 / 师 / 团 / 营
-- ------------------------------------------------------------
SELECT '4.建制层级非法' AS chk, IFNULL(echelon, '(空)') AS echelon, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `echelon` IS NULL
   OR `echelon` NOT IN ('方面军', '集团军', '军', '师', '团', '营')
GROUP BY `echelon`;

-- ------------------------------------------------------------
-- 5. 武装力量与阵营不匹配（应为 0 行）
--    例如 camp=地方军阀 却写 forces=八路军
-- ------------------------------------------------------------
SELECT '5.武装力量与阵营不匹配' AS chk, camp, IFNULL(forces, '(空)') AS forces, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `forces` IS NULL OR `forces` = ''
   OR (`camp` = '共产党'   AND `forces` NOT IN ('红军', '八路军', '新四军', '人民解放军', '工农革命军', '华南抗日纵队', '国民革命军'))
   OR (`camp` = '国民党'   AND `forces` NOT IN ('国民革命军', '国民党军', '东北军', '西北军'))
   OR (`camp` = '地方军阀' AND `forces` NOT IN ('川军', '滇军', '桂系', '晋绥军', '西北军', '马家军', '粤系', '湘军',
                                                '黔军', '鄂军', '陕军', '奉系', '皖系', '直系', '北洋军阀', '鲁军', '地方军阀'))
   OR (`camp` = '日本'     AND `forces` NOT IN ('日军', '关东军', '伪军'))
   OR (`camp` = '苏联'     AND `forces` <> '苏军')
   OR (`camp` = '美国'     AND `forces` <> '美军')
   OR (`camp` = '英国'     AND `forces` <> '英军')
   OR (`camp` = '德国'     AND `forces` <> '德军')
GROUP BY `camp`, `forces`;

-- ------------------------------------------------------------
-- 6. 缺区县（预期内：仅 台湾/台北市 1 行）
--    处理建议：补 district（必须与 DataV 区划名一致）
-- ------------------------------------------------------------
SELECT '6.缺区县' AS chk, province, city, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `district` IS NULL OR `district` = ''
GROUP BY `province`, `city`;

-- ------------------------------------------------------------
-- 7. 区县名后缀异常（应为 0 行）
--    正常应以 区/县/市/旗/林区/特区 结尾
-- ------------------------------------------------------------
SELECT '7.区县名后缀异常' AS chk, province, city, district, COUNT(*) AS rows_cnt
FROM `situation_troop`
WHERE `district` IS NOT NULL AND `district` <> ''
  AND `district` NOT REGEXP '(区|县|市|旗|林区|特区|新区)$'
GROUP BY `province`, `city`, `district`;

-- ------------------------------------------------------------
-- 8. 坐标缺失或越界（应为 0 行）
--    国境参考范围：75–135E，18–54N
-- ------------------------------------------------------------
SELECT '8.坐标缺失或越界' AS chk, province, city, district, lng, lat
FROM `situation_troop`
WHERE `lng` IS NULL OR `lat` IS NULL
   OR `lng` < 75 OR `lng` > 135 OR `lat` < 18 OR `lat` > 54
LIMIT 50;

-- ------------------------------------------------------------
-- 9. 完全重复记录（应为 0 行）
--    同年同区县同阵营同番号重复登记
-- ------------------------------------------------------------
SELECT '9.完全重复记录' AS chk, period, year, province, city, district, camp, unit_name, COUNT(*) AS rows_cnt
FROM `situation_troop`
GROUP BY `period`, `year`, `province`, `city`, `district`, `camp`, `unit_name`
HAVING COUNT(*) > 1;

-- ------------------------------------------------------------
-- 10. 同年同区县多阵营并存（提示行，用于人工复核）
--     抗日游击区、拉锯区属于合理情况；
--     若某阵营条数远少于主控方，考虑删除该条
-- ------------------------------------------------------------
SELECT '10.同区县多阵营' AS chk, year, province, city, district,
       GROUP_CONCAT(CONCAT(camp, '×', cnt) ORDER BY cnt DESC SEPARATOR ' / ') AS camps
FROM (
  SELECT `year`, `province`, `city`, `district`, `camp`, COUNT(*) AS cnt
  FROM `situation_troop`
  WHERE `district` IS NOT NULL AND `district` <> ''
  GROUP BY `year`, `province`, `city`, `district`, `camp`
) t
GROUP BY `year`, `province`, `city`, `district`
HAVING COUNT(*) > 1
ORDER BY `year`, `province`, `city`
LIMIT 200;

-- ------------------------------------------------------------
-- 11. 推算数据占比（用于跟踪整理进度，目标逐月下降）
-- ------------------------------------------------------------
SELECT '11.数据来源构成' AS chk,
       CASE WHEN `remark` = '区县驻防（按上级驻地推算）' THEN '推算待核实' ELSE '原始/已核实' END AS data_status,
       COUNT(*) AS rows_cnt,
       COUNT(DISTINCT CONCAT(`province`, '|', `city`, '|', `district`)) AS regions
FROM `situation_troop`
GROUP BY data_status;

-- ------------------------------------------------------------
-- 12. 层级错位：district 填成了同省另一个地级市（应为 0 行）
--     典型坑：吉林省 / 吉林市 前两字相同，容易把长春市当成吉林市的区县
-- ------------------------------------------------------------
SELECT '12.区县填成地级市' AS chk, t.province, t.city, t.district, COUNT(*) AS rows_cnt
FROM `situation_troop` t
JOIN (SELECT DISTINCT `province`, `city` FROM `situation_troop`) c2
  ON c2.`province` = t.`province` AND c2.`city` = t.`district` AND c2.`city` <> t.`city`
GROUP BY t.province, t.city, t.district;
