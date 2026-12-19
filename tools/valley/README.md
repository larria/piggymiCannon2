# 演习场美术源文件

这里保存制作网页资源的 Blender Python 场景与打包脚本。浏览器直接读取仓库内的 WebP、字体和图集坐标。运行游戏或构建 Pages 无需 Blender。

[角色原图对照](../../docs/crew-comparison.jpg) · [原画细看](http://127.0.0.1:4175/research/portraits.html?portrait=fox) · [五个相机角度](../../docs/crew-angles.jpg) · [追光实拍](../../docs/crew-light.jpg) · [相册成片](../../docs/crew-studio.jpg) · [表情实拍](../../docs/crew-expressions.jpg) · [渲染方案与实测](../../research/WEBGPU_CANVAS.md)

## 重新出图

从项目根目录执行。此次使用 Blender 5.3.1、Python 3.9、Pillow 11.3 与 NumPy。Blender 自带 bpy 和 NumPy，系统 Python 用来排版和打包。环境变量 `BLENDER` 可指定可执行文件路径。向 `CJK_FONT` 提供中文字体路径可重建审核图，未指定时依次尝试系统中文字体。网页标题使用仓库自带的 Noto Sans SC 子集，新增字形时需重新生成子集。

```sh
python3 -m pip install -r tools/valley/requirements.txt
python3 tools/valley/render.py all --threads 6
npm run build:pages
```

渲染按顺序进行，先在 `tools/valley/film/` 写入 RGBA 和单项日志，全部完成后再导出。这个目录由 Git 忽略。重新出图会覆盖对应的网页资源、坐标与审核图，建议先保存自行修改的内容。

| 任务 | 美术工作 | 输出 |
| --- | --- | --- |
| `portraits` | `plush.py`、`fur.py`、`crew.py` 生成绒毛、服饰、表情和独立手臂 | 大头像、缩略图、首页两档图集 |
| `normals` | `normals.py` 生成 8 个表情和 4 个正面角色的材质通道，`surfaces.py` 对绒毛边界扩色，`horizon.py` 输出天际线和星空 | 首页材质区域、4 张独立 768 方图 `*-surface.webp` 和相册背景 |
| `views` | `turn.py` 移动正交相机，光源固定，使用完整角色 | 4 × 7 张环视图集和五视角审核图 |
| `sweep` | `normals.py` 按 `views` 相机路径导出 252 帧材质，`sweep_pack.py` 对齐每一格 | `public/valley/lighting/` 共 28 张 1152 方图 |
| `cast` | 四人各 12 组反应和 4 组独立衣袖、手、尾部等图块 | `players.webp`，8 × 8 格 |
| `stage` | 草地、山丘、热气球、风车、花和标题等分层 | `meadow.webp` 2560 方图、`pocket.webp` 1792 方图和相应坐标 |
| `maps` | 七幅独立场景、各自的气氛色和层次 | `land-*.webp` 和预览图 |
| `icons` | 入口小插画 | `public/valley/` 下的 WebP |

首页角色、场景和材质共用图集。从空的中间目录首次出图可运行 `all`，只重建首页可一起运行 `portraits stage normals maps`。之后可以单独重跑其中一组。修改轮廓或手势时同时更新对应材质、正面肖像与视角帧。坐标文件和对应 WebP 需同步更新。

`badges.py` 从 1440 方图的正面肖像和地图取景，生成 `public/valley/*-card.webp`（960）。对局中长按头像先看原画，再点名片才切换到这张图。`public/portraits/opening-*.webp`（160）由原项目提供，重建过程保留这四张开场缩略图。单独制作地图时，会在已有角色中间帧的情况下刷新名片。比较图读取原始 PNG 和新名片。咪猪头与大猪头的原头像为 960 × 960，咪外婆与小黄鱼的原头像为 512 × 512。原始头像、音频都不经过 Blender。

```sh
python3 tools/valley/render.py portraits stage normals maps --render-only
python3 tools/valley/render.py portraits stage normals maps --pack-only
python3 tools/valley/render.py views sweep
python3 tools/valley/views_pack.py --actor fox --sheet 3
```

## 对照与连续性

- 咪猪头保留粉色垂耳、抬起的小蹄、护目镜和皮带。小黄鱼保留眼睫、奶白脸颊、金色尾鳍和敬礼手势。
- 大猪头不戴帽，三缕额发、宽脸、微笑和竖起的拇指是识别重点。咪外婆不戴帽，保留粉色卷毛、尖耳、弯眼睫毛、蓝鼻、白尾尖和望远镜。
- 原头像保留在 `public/portraits/`，原始文件的尺寸与校验仍由构建检查。修改头部比例时一起检查相册、眨眼、流泪位置、普通近景和横屏最小尺寸。
- 每位角色从左 38.75° 到右 38.75°，间隔 1.25°，第 31 帧为正面，索引从 0 起。原始帧为 768 × 768，网站每格为 672 × 672，九格组成 2016 × 2016 的一张图集。与 `src/scene/orbit.ts` 中的索引和尺寸保持一致。
- 追光正面以 1440 头像和 768 材质图合成。转动时将同一格的 672 颜色图与 384 材质图配对，相机、姿势与头部倾角必须一致。调整轮廓后应同时重建 `views sweep`。普通转动不需要材质图。回正时追光恢复高清肖像，纯移光不更换纹理。
- WebGPU 和 WebGL 2 共用相机空间法线和光泽数据。Canvas 2D 使用两层渐变混合并恢复原透明轮廓。打开[滑动对比](http://127.0.0.1:4175/research/compare.html?project=game&portrait=fox&light=moon&split=54)，检查护目镜、眼睛、皮带扣、望远镜、毛边和尾鳍。拖动底部刻度时观察跨图集的接缝，点击相机后检查头像导出。
- `src/scene/orbit.ts` 限制当前角色的相邻缓存，`sheet-worker.ts` 解码角度图，`studio.ts` 合成材质与光位，`photograph.ts` 从当前视角复制像素并补齐天空。保存会去掉全部控件，PNG 边长为普通与放大 1440、追光正面 1280、角度图 672 像素。
- 角度渲染中断后可重新运行 `views`，相同建模代码、Blender 版本和参数下会复用已完成帧。若手动修改了中间文件，可移走相应的 `.sha256` 标记以重新渲染。其余组会重新渲染全部指定帧。
- Cycles 降噪与平台计算可能有细微像素差异。请核对图集边界、眼鼻、发丝和衣领，再看连续拖动时的遮挡关系。

