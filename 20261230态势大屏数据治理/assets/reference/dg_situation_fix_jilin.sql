-- ============================================================
--  态势大屏 · 吉林数据修正
--  库：dg_situation    表：situation_troop
--  问题：吉林省的省名与吉林市前两字相同，早期脚本把「吉林省的下级地级市」
--        误当成「吉林市的区县」，导致 8 条推算记录落在 长春市/四平市 等地级市上，
--        另有 1 条原始记录（奉军，id=220）也把长春写成了吉林市的区县。
--  处理：推算行改到吉林市真实区县；原始行归位到长春市宽城区。
--  可重复执行。
-- ============================================================

SET NAMES utf8mb4;
USE `dg_situation`;

UPDATE `situation_troop` SET `district` = '昌邑区', `lng` = 126.570766, `lat` = 43.851118 WHERE `id` = 2482;
UPDATE `situation_troop` SET `district` = '龙潭区', `lng` = 126.561429, `lat` = 43.909755 WHERE `id` = 2483;
UPDATE `situation_troop` SET `district` = '船营区', `lng` = 126.552390, `lat` = 43.843804 WHERE `id` = 2484;
UPDATE `situation_troop` SET `district` = '丰满区', `lng` = 126.560759, `lat` = 43.816594 WHERE `id` = 2485;
UPDATE `situation_troop` SET `district` = '永吉县', `lng` = 126.501622, `lat` = 43.667416 WHERE `id` = 2486;
UPDATE `situation_troop` SET `district` = '蛟河市', `lng` = 127.342739, `lat` = 43.720579 WHERE `id` = 2487;
UPDATE `situation_troop` SET `district` = '桦甸市', `lng` = 126.745445, `lat` = 42.972093 WHERE `id` = 2488;
UPDATE `situation_troop` SET `district` = '舒兰市', `lng` = 126.947813, `lat` = 44.410906 WHERE `id` = 2489;

-- 奉系后方基地在长春，不在吉林市
UPDATE `situation_troop`
SET `city` = '长春市', `district` = '宽城区', `lng` = 125.342828, `lat` = 43.903823
WHERE `id` = 220;
