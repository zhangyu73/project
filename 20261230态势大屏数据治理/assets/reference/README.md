# 参考件归档说明

本目录是 `态势大屏Demo` 中与数据治理直接相关的**快照副本**，随需求一起入库，目的是让接手人只 clone 需求仓库也能看懂"作业说明书 + 校验口径 + 回写方式"。

| 文件 | 来源 | 用途 |
|---|---|---|
| `数据整理规范.md` | `态势大屏Demo/docs/数据整理规范.md` | 交给其他 agent 的作业说明书：表结构、枚举、行政区规则、已知问题 |
| `dg_situation_checks.sql` | `态势大屏Demo/sql/dg_situation_checks.sql` | 12 组自动校验，改完数据必须跑 |
| `dg_situation_import_template.sql` | `态势大屏Demo/sql/dg_situation_import_template.sql` | CSV → 临时表 → 按 id 更新/插入/删除，自动先备份 |
| `dg_situation_fix_jilin.sql` | `态势大屏Demo/sql/dg_situation_fix_jilin.sql` | 吉林层级错位修正样例，可作改动写法参考（可重复执行） |

## 注意

1. **权威副本在项目目录**（上表"来源"列）。这里只是快照，两边出现分叉时，以 `态势大屏Demo/` 下的文件为准，并回来同步本目录。
2. **全量数据不在本仓库**：`situation_troop_export.csv`（621KB）与 `dg_situation_troop_dump.sql`（720KB）会随每轮校正变动，放在 `态势大屏Demo/data/`、`态势大屏Demo/sql/`，避免仓库里存两份会漂移的数据。
3. 快照版本：2026-12-30（对应基线 2816 行 / 原始 332 / 推算 2484）。
