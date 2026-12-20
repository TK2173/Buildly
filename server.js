import express from "express";
import cors from "cors";
import crypto from "crypto";

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

const PORT = process.env.PORT || 10000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const CHAT_ID = process.env.CHAT_ID;

// Проверка подлинности Telegram
function verifyTelegramData(initData) {
  if (!BOT_TOKEN || !initData) return null;

  try {
    const params = new URLSearchParams(initData);
    const receivedHash = params.get("hash");

    if (!receivedHash) return null;

    params.delete("hash");

    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(BOT_TOKEN)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const received = Buffer.from(receivedHash, "hex");
    const calculated = Buffer.from(calculatedHash, "hex");

    if (
      received.length !== calculated.length ||
      !crypto.timingSafeEqual(received, calculated)
    ) return null;

    const authDate = Number(params.get("auth_date"));

    if (
      !Number.isFinite(authDate) ||
      Math.abs(Date.now() / 1000 - authDate) > 86400
    ) return null;

    const user = JSON.parse(params.get("user") || "null");

    if (!user || !user.id) return null;

    return user;
  } catch {
    return null;
  }
}

app.get("/", (req, res) => {
  res.json({
    service: "BUILDLY API",
    status: "online"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Авторизация через Telegram
app.post("/auth/telegram", (req, res) => {
  const user = verifyTelegramData(req.body?.initData);

  if (!user) {
    return res.status(401).json({
      success: false,
      error: "Telegram authorization failed"
    });
  }

  return res.json({
    success: true,
    user: {
      id: user.id,
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      username: user.username || "",
      photo_url: user.photo_url || ""
    }
  });
});

// Отправка заказов
app.post("/orders", async (req, res) => {
  try {
    const {
      category,
      description,
      budget,
      deadline,
      refs,
      contact
    } = req.body || {};

    const telegram = String(contact?.telegram || "").trim();
    const email = String(contact?.email || "").trim();

    if (
      typeof category !== "string" ||
      typeof description !== "string" ||
      !category.trim() ||
      description.trim().length < 10
    ) {
      return res.status(400).json({
        error: "Проверьте категорию и описание заказа"
      });
    }

    if (!telegram && !email) {
      return res.status(400).json({
        error: "Укажите контакт для связи"
      });
    }

    if (!BOT_TOKEN || !CHAT_ID) {
      return res.status(503).json({
        error: "Telegram пока не настроен"
      });
    }

    const message = [
      "🚀 НОВЫЙ ЗАКАЗ BUILDLY",
      "",
      "📂 Категория: " + category,
      "",
      "📝 Описание:",
      description,
      "",
      "💰 Бюджет: " + (budget || "Не указан"),
      "📅 Срок: " + (deadline || "Не указан"),
      "📎 Материалы: " + (refs || "Нет"),
      "",
      "📞 Telegram: " + (telegram || "Не указан"),
      "✉️ Email: " + (email || "Не указан")
    ].join("\n");

    const response = await fetch(
      "https://api.telegram.org/bot" + BOT_TOKEN + "/sendMessage",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text: message
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram error:", result);
      return res.status(502).json({
        error: "Не удалось отправить уведомление"
      });
    }

    return res.status(201).json({
      success: true,
      message: "Заказ отправлен"
    });

  } catch (error) {
    console.error("Order error:", error);

    return res.status(500).json({
      error: "Ошибка обработки заказа"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("BUILDLY API started on port " + PORT);
});
