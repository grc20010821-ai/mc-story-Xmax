# 🎬 mc-story-Xmax · RicksClips 风格 2.5D/3D 懒人短视频矩阵工厂

对标 YouTube 现象级 4.88 亿播放频道 `@RicksClips3000` 打造的 **零视频大模型 API 成本、代码驱动 2.5D/3D 本地自动化矩阵出片系统**。

- **视觉内核**：`Three.js WebGL2` 3D 真实光影场景（带实时投影、墨线轮廓与材质贴图）+ `Canvas2D` 扁平粗描边表情豆子人绑定（8 种表情、自动口型同步、手持道具）+ **全片无硬切 Ease-out 自动甩镜** + **`"You see..."` 午夜深蓝聚光灯自动变奏**。
- **音频内核**：默认零门槛免费多语种高表现力神经配音（`edge-tts`，支持随时无缝接入 `ElevenLabs` 克隆音色）+ **毫秒级逐词对齐去气口** + **频道独立程序化配乐 & 卡点音效** + **人声侧链闪避（Sidechain Ducking）与 `-14 LUFS` 平台标准响度母带**。
- **矩阵防关联**：预置 **5 个跨语种差异化矩阵频道**（美区英语双垂类、拉美西语、巴西葡语、国内抖音/视频号/B站中文号），每个号自动应用不同的**主角帽子穿搭、3D 小镇世界观钢印、字幕强调色与独立配乐调式**。

---

## 🛋️ 懒人最爽用法：一句话全自动写稿 + 多号裂变出片

在 **Antigravity** 或 **Claude Code** 中打开本项目，**无需碰任何代码或参数**，直接对 AI 说一句话：

> `帮我围绕【1925年骗子两次把埃菲尔铁塔当废铁卖掉】写一个6步悖论剧本，并用英文主号和中文号一键裂变渲染成片。`

AI 会自动读取内置技能 `.agents/skills/ricksclips-matrix-factory/SKILL.md`，完成：
1. 史实核查与 **6 步悖论剧本公式** 多语种编排（写入 `stories/<slug>.json`）；
2. 自动配音、去气口提速、逐词时间戳对齐与 `-14 LUFS` 侧链混音；
3. 无头浏览器 WebGL2 逐帧渲染 `1080×1920` 竖屏 MP4 成片；
4. 自动生成 **竖屏高点击封面图 `cover.jpg`**、**9 宫格视觉质检单 `qa_sheet.jpg`** 以及 **可直接复制的标题/标签/置顶互动评论文案 `publish_kit.md`**。

---

## 🖥️ 可视化网页控制台（点点鼠标就能跑矩阵）

如果你不想记命令，直接启动本地可视化控制台：

```bash
# 首次克隆到本地电脑先跑一次环境安装（自动装好 Three.js 与 Python 依赖）
bash setup.sh

# 启动可视化矩阵控制台
python3 matrix.py studio --port 8765
```

浏览器打开 `http://localhost:8765` 即可勾选矩阵账号、一键批量渲染、在线预览成片与 3D 机位、一键复制标题与置顶评论。

---

## ⚡ 命令行一键批处理速查

```bash
# 1. 查看所有已配置的差异化矩阵频道
python3 matrix.py channels

# 2. 单频道出片（--quality 可选 pro[1080x1920] / standard[720x1280] / draft[540x960]）
python3 matrix.py render --story stories/spike_steering_paradox.json --channel us_paradox_main --quality pro

# 3. 一鱼多吃：一条母本一键裂变所有语种矩阵号（自动按各语种配音重算每个 3D 镜头时长！）
python3 matrix.py fission --story stories/spike_steering_paradox.json --channels all --quality pro

# 4. 睡前挂机批量出片：把 stories/ 下所有剧本一次性全部渲染完
python3 matrix.py batch --channels us_paradox_main,cn_kexue_qitan --quality pro
```

---

## 🎙️ 进阶：接入你自己的 ElevenLabs 专属克隆音色（起号获利推荐）

默认开箱即用免费的微软神经语音（`edge-tts`），**0 成本即可跑通全部流程**。当你准备正式冲击百万播放并申请 YouTube YPP 获利时，建议用自己或配音员的 10 分钟干音在 ElevenLabs 克隆专属音色：

1. 设置环境变量：`export ELEVENLABS_API_KEY="你的密钥"`
2. 打开 `config/channels.json`，在对应频道的 `voice.elevenlabs_voice_id` 中填入你的 Voice ID 即可，管线会自动切换至 ElevenLabs 字符级时间戳接口。

---

## 📂 目录结构与产物说明

```text
mc-story-Xmax/
├── config/channels.json        # 5 个预设跨语种矩阵账号配置（音色/穿搭/配色/配乐/小镇钢印）
├── engine/                     # Three.js WebGL2 2.5D/3D 场景、纸片人骨骼表情与自动甩镜导演内核
├── pipeline/                   # 自动配音逐词对齐、程序化配乐音效合成、-14 LUFS 混音与无头渲染器
├── stories/                    # 多语种 6 步悖论剧本母本库（内置佩兹曼方向盘钢刺、古代水手镇浪油等）
├── studio/index.html           # 懒人可视化矩阵网页控制台
├── .agents/skills/             # AI 助手一句话全自动写稿出片技能包
├── matrix.py                   # 一键矩阵 CLI 与 Studio 服务入口
└── output/<story>/<channel>/   # 自动交付目录：
    ├── final_short.mp4         # 最终竖屏有声成片（含逐词跳动描边字幕 + BGM + 音效）
    ├── cover.jpg               # 自动压制大字钩子的高点击竖屏封面
    ├── qa_sheet.jpg            # 9 宫格全片关键帧时间戳质检图
    └── publish_kit.md          # 直接复制粘贴的爆款标题、简介标签与置顶互动评论
```