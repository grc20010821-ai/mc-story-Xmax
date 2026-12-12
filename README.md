# 🎬 mc-story-Xmax v2 · English-Only Cinema A+B Shorts Factory

对标 `@RicksClips3000` 电影级质感的 **全英文 A+B 混合管线短视频工厂**，专为 **Windows 独显主机（已针对 `i5-14600KF + RTX 3070 Ti 8GB + 16GB RAM` 深度调优）** 与懒人全自动工作流打造。

## ✨ v2 A+B 电影级核心升级

1. **B 侧真 3D 精模资产库（彻底告别方块拼贴）**
   - 内置 `blender_studio/build_assets.py`，通过 **Blender 4.x** 导角、平滑着色与多材质槽导出真实风格化 PBR `.glb` 资产包（`assets/glb/`：流线黄色出租车含透明驾驶舱/方向盘/车镜/镀铬格栅、多款凹窗带檐廊的 3D 建筑、蓬松树冠、复古铁艺路灯、9 英寸皮革镀铬方向盘钢刺特写、钢架事故计数牌、雕塑云朵、黄铜金库门）。
   - 内置低成本 **AI 3D 专属道具桥接（`pipeline/ai_prop_bridge.py`）**：支持 `Tripo3D`（~\$0.15/个）、`Meshy` 与 `Poly Haven CC0` 一键生成故事专属 `.glb` 道具并自动挂载进 3D 场景。
2. **A 侧电影级 WebGL2 后期渲染管线（`engine/post_cinema.js`）**
   - `RoomEnvironment` PBR 环境反光 + **屏幕空间 3D 深度/法线墨线描边** + **镜头级浅景深散景虚化（DepthOfField Bokeh）** + **高光泛光（Bloom）** + **ACES 暖金/冷蓝电影调色** + **SMAA 抗锯齿** + **体积光柱与撞车烟雾特效**。
   - **RTX 3070 Ti 硬件满血加速**：Windows 下自动启用 `D3D11 GPU WebGL2 + 2K 软阴影 + NVIDIA h264_nvenc 硬件编码`，1080×1920 @ 30fps 成片仅需约 **40–60 秒**，内存占用 `< 2.2GB`。
3. **2.5D 角色解剖与 22–26 镜高频演出（告别站桩重复画面）**
   - 按实测比例重构角色（`H/W=0.93` 非对称手绘超椭圆头、深紫褐粗细渐变墨线、3.5 头身修长成人比例、每 1.5s 自然 4 帧眨眼、14 种全身表演姿态含**车内惊恐握方向盘、边开车边玩手机、夜晚弯腰拧扳手、举牌游行**）。
   - 每 **2.0–2.6 秒** 切换一个具象视觉梗与对称 Ease-in-out 运镜，配合 6 帧撞击震屏与速度线，彻底消除停留空镜。
4. **全英文整篇一口气连贯配音（彻底根治卡顿停顿）**
   - 整篇 220–240 词英文独白一次性连贯合成（支持 **ElevenLabs 专属美式讲故事音色** 或免费 `edge-tts` 神经语音），再通过余弦交叉淡变仅压缩 `>0.16s` 的多余死气口，完整保留美式抑扬顿挫与连读重音，所有 22+ 个视觉节拍自动提前 2 帧精准锚定到对应台词。

---

## 🛋️ Windows (`14600KF + RTX 3070 Ti`) 懒人三步上手

### 1. 首次一键安装环境（PowerShell 跑一次即可）
```powershell
git clone https://github.com/grc20010821-ai/mc-story-Xmax.git
cd mc-story-Xmax
powershell -ExecutionPolicy Bypass -File setup.ps1
```

### 2. 配置 ElevenLabs 低成本 Pro 美式配音（强烈推荐，约 \$0.15/条）
在系统环境变量中设置 `ELEVENLABS_API_KEY`，并在 `config/channels.json` 填入你的 Voice ID（不填则默认免费用微软神经语音 `en-US-AndrewMultilingualNeural`）。

### 3. 一键出片或双击打开可视化控制台
- **点点鼠标懒人模式**：直接双击 **`launch_studio.bat`** 打开网页控制台。
- **命令行极速质检 + 出片**：
  ```powershell
  # 4 秒先出 12 宫格分镜质检图确认零穿模
  python matrix.py stills --story stories/spike_steering_paradox.json --channel us_paradox_lab --quality standard

  # RTX 3070 Ti 满血渲染 1080x1920 @ 30fps 成片 + 封面 + 发布文案
  python matrix.py render --story stories/spike_steering_paradox.json --channel us_paradox_lab --quality pro
  ```
- **AI 一句话全自动出新片**：在 Antigravity / Claude Code 里直接说：
  > `Make a 55-second RicksClips-style English Short about [your topic] with 22+ visual beats and render it for us_paradox_lab.`

---

## 📂 预置 3 个高 RPM 全英文垂类矩阵频道 (`config/channels.json`)

| 频道 ID | 垂类方向 | 专属视觉人设 & 配乐指纹 |
| :--- | :--- | :--- |
| `us_paradox_lab` | 行为心理学、认知陷阱与日常科学悖论 | 红白卡车帽 / 青绿工装 / Pizzicato 进行曲 |
| `us_odd_history` | 冷门军事发明、航海奇谋与工程史反转 | 飞行员护目镜 / 暖橙马甲 / 军鼓推进 |
| `us_wild_heists` | 真实荒诞高智商骗局、越狱与法律漏洞 | 复古贝雷帽 / 靛蓝卫衣 / 悬疑拨弦 |