-- 今は保存していない個人情報のうち、以前のログインで残ったものを消す。
-- 対象は Google が発行した鍵と、接続元の IP アドレス・ブラウザの種類だけ。
-- 利用者、絵文字、ログイン状態はそのまま残る。

UPDATE "accounts"
SET
  "accessToken" = NULL,
  "refreshToken" = NULL,
  "idToken" = NULL,
  "accessTokenExpiresAt" = NULL,
  "refreshTokenExpiresAt" = NULL;

UPDATE "sessions"
SET
  "ipAddress" = NULL,
  "userAgent" = NULL;
