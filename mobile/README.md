# 财税云台移动端（React Native / Expo）

这是企业主 + 代账员工移动端的 React Native 工程骨架，和桌面端共用 FastAPI。

## 运行

```bash
cd mobile
npm install
npx expo start
```

在手机安装 Expo Go 后扫码，或运行 `npm run android` / `npm run ios`。

## API 地址

默认 `http://192.168.1.100:8000/api/v1`，请改成运行后端的电脑局域网 IP：

```bash
set EXPO_PUBLIC_API_BASE_URL=http://你的IP:8000/api/v1
```

## 已包含

- 真实手机号密码登录，Token 存 SecureStore。
- 首页概览、待办申报、客户列表、审批提示、我的。
- 退出登录。

## 边界

- 原生打包/应用商店签名需要 Expo/EAS 账号。
- 开票、申报、付款等写操作仍要求在桌面端人工审批。
