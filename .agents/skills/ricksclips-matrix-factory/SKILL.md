---
name: ricksclips-matrix-factory
description: 全自动生成 @RicksClips3000 风格的 2.5D/3D 竖屏动画故事科普短视频与多语种矩阵成片（剧本6步悖论公式、自动配音逐词对齐、3D甩镜与深蓝揭秘打光、-14 LUFS侧链混音、封面与发布文案）。当用户提出“做一条关于XX的视频”、“写个RicksClips风格剧本并出片”、“批量裂变矩阵短视频”时激活。
---

# RicksClips 2.5D/3D 懒人矩阵出片工厂 (`mc-story-Xmax`)

本技能将用户的**一句话选题或草稿**全自动转化为**多账号、多语种的 1080×1920 竖屏有声动画成片 + 封面图 + 标题标签置顶评论包**，全程在本地/开发机通过 `Three.js WebGL2 + FFmpeg` 渲染，零视频大模型 API 费用。

## 一、 懒人全自动执行流程（禁止把半成品丢给用户！）

除非遇到必须人工决策的阻塞问题，否则收到用户的选题需求后，请**一气呵成自动执行完以下 4 步**：

### Step 1：事实核查与 6 步悖论剧本编写
1. 核查选题背后的真实历史细节、精确数字或科学效应名称（真实细节越反直觉，评论区互动率越高）。
2. 根据剧情选择最匹配的内置 3D 场景（`world_set`）：
   - `city_street`：现代城市街道、出租车车流、事故天数计数牌、方向盘钢刺特写（适合都市奇案、心理学/经济学悖论、交通/日常科普）。
   - `highway`：笔直荒原公路、千株 3D 摇曳草丛、孤树/警示牌/树桩、巡逻警车（适合目标固着、野外奇闻、公路实验）。
   - `sea_storm`：3D 双帆船追逐、动态顶点风浪海面、金色镇浪油平静区（适合航海历史、海盗奇谋、流体/物理冷知识）。
   - `fortress`：3D 石砌城墙、虎纹战旗、82 孔神机箭战车齐射（适合古代战争奇谋、冷门武器发明、历史战役反转）。
   - `vault_prison`：带频道专属钢印的黄铜银行金库大门与室内剧场（适合高智商骗局、越狱奇案、金融商业荒诞史）。
3. 在 `stories/<slug>.json` 中按 schema 写入多语种 `tracks`（默认至少同时生成 `en` 英文高单价轨道与 `zh` 中文轨道；若用户要求全球裂变，一并生成 `es` 西语和 `pt` 葡语轨道）。

### Step 2：严守 20/20 爆款“6 步悖论剧本公式”
每个语种轨道包含 **6–8 个 `beats`**，英文总词数控制在 **180–235 词**（中文约 **280–360 字**），0 片头废话、0 结尾求赞：
1. **`1_hook`（第 1 句，荒诞事实钩子）**：绝不提问！直接把反常识行为或悖论当成事实砸出来（`shot: "establish_wide"`, 顶部配简短冲击 `badge`）。
2. **`2_setup`（具象场景锚定）**：现在时态，交代具体小人物身份与精确数字（`shot: "action_side"` 或 `"hero_low"`）。
3. **`3_mockery`（旁人嘲讽与冲突升级）**：质疑者用一句冷幽默直接引语吐槽主角（`shot: "two_shot"`, `speaker: "doubter"`, `poses.doubter.mood: "angry"` 或 `"mocking"`），主角冷脸固执坚持（`mood: "deadpan"`）。
4. **`4_turn`（打脸奇迹或荒诞反转）**：危机爆发但主角奇招奏效（`shot: "dutch_crisis"`, 配合 `world_event` 触发 3D 动态机关）。
5. **`5_you_see`（灵魂转折 `"You see,"` / `"其实，"` + 生活神比喻）**：**必须设置 `"light": "explain_blue"` 和 `"shot": "explain_spot"`、"world_event": "analogy_show"`**！此时 3D 世界会自动切换为午夜深蓝聚光灯模式，配乐自动切入深沉悬疑脉冲，用大白话 + 日常生活比喻讲透原理。
6. **`6_payoff`（黑色幽默收尾）**：1 句话反转金句收束（`shot: "payoff_punch"`），最后一个词刚落即硬切结束，触发无缝重播循环。

### Step 3：可用参数速查表（`stories/<slug>.json`）
- **`shot`（无硬切自动甩镜机位）**：`establish_wide` | `hero_low` | `doubter_close` | `two_shot` | `action_side` | `dutch_crisis` | `explain_spot` | `payoff_punch`
- **`light`（3D 灯光氛围）**：`warm_day` | `tension_sunset` | `storm_dark` | `explain_blue`
- **`poses.<char>.mood`（8 种表情）**：`neutral` | `deadpan` | `smug` | `mocking` | `shocked` | `panicked` | `angry`
- **`poses.<char>.action`（肢体动作）**：`idle` | `talk` | `point` | `walk` | `panic` | `pour` | `chop` | `mock_laugh`
- **`poses.<char>.prop`（手持道具）**：`none` | `spike` | `oil_jug` | `axe` | `torch` | `shovel` | `cash_bag` | `clipboard`
- **`cast.<char>.hat`（帽子/头饰）**：`cap_red_white` | `goggles` | `beret` | `cap_back` | `sheriff` | `captain` | `pirate` | `helmet` | `none`
- **`cast.<char>.outfit`（服装）**：`workshirt` | `hoodie` | `vest` | `jumpsuit`

### Step 4：一键执行矩阵裂变渲染与 9 宫格视觉质检
在项目根目录运行：
```bash
# 一键裂变渲染所有匹配语种的矩阵频道（正式发布用 --quality pro，快速试片用 --quality standard）
python3 matrix.py fission --story stories/<slug>.json --channels all --quality pro
```
渲染完成后，用 `view_file` 查看输出的 `output/<slug>/<channel_id>/qa_sheet.jpg`（9 宫格带时间戳质检图）和 `cover.jpg`，确认：
- 白头角色轮廓清晰、无遮挡出画；
- 第 5 步 `"You see..."` 成功切换为深蓝聚光灯（`explain_blue`）；
- 字幕位于中下部（`~71%` 高度）且无乱码；
最后直接向用户汇报成片路径 `final_short.mp4`、`cover.jpg` 及 `publish_kit.md`！
