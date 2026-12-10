# Dragonfall HTML5 / PWA Prototype

## 本地预览
在项目目录运行：

```bash
python -m http.server 8000
```

浏览器打开 `http://localhost:8000`。请使用 HTTP 服务，不要直接双击 index.html；Service Worker 需要 HTTPS 或 localhost。

## 部署到 iPhone
将整个文件夹内容上传到支持 HTTPS 的静态托管（例如 GitHub Pages / Cloudflare Pages）。在 iPhone Safari 打开部署地址，点分享 → 添加到主屏幕。首次打开需联网加载完整资源，之后 Service Worker 会缓存核心文件，支持离线启动。

## 当前原型
- HTML Canvas 2D 等距投影视图
- 复用 Godot 版本的 16 张玩家动画帧、8 种地面纹理、4 栋营地建筑
- 营地 / 12 个区域切换
- 键盘 WASD / 方向键及触控虚拟摇杆
- 普通攻击、4 个技能、怪物追击与近战、经验升级、金币掉落
- 建筑和场景障碍碰撞、NPC 对话入口
- 本机 localStorage 存档、PWA manifest、Service Worker 离线缓存

## 当前限制
这是第一阶段可玩原型，不是完整成品。怪物/NPC 美术、任务系统、装备背包、完整地图解锁条件、音效和更精细的碰撞/动画仍需继续制作。iOS Safari 实际安装、离线和性能表现需在真实 iPhone 上验证。
