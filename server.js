import express from "express";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

const PORT = process.env.PORT || 10000;
const BOT_TOKEN = process.env.BOT_TOKEN;
const CHAT_ID = process.env.CHAT_ID;

app.get("/", (req, res) => {
res.json({
service: "BUILDLY API",
status: "online",
version: "1.0.0"
});
});

app.get("/health", (req, res) => {
res.json({ status: "ok" });
});

app.post("/orders", async (req, res) => {
try {
const { name, contact, category, description } = req.body;

if (!name || !contact || !category || !description) {
  return res.status(400).json({
    error: "Заполните все обязательные поля"
  });
}

if (!BOT_TOKEN || !CHAT_ID) {
  return res.status(503).json({
    error: "Уведомления пока не настроены"
  });
}

const message = [
  "🚀 НОВЫЙ ЗАКАЗ BUILDLY",
  "",
  👤 Имя: ${name},
  📞 Контакт: ${contact},
  📂 Категория: ${category},
  "",
  "📝 Описание:",
  description
].join("\n");

const response = await fetch(
  https://api.telegram.org/bot${BOT_TOKEN}/sendMessage,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: CHAT_ID,
      text: message
    })
  }
);

if (!response.ok) {
  throw new Error("Telegram notification failed");
}

return res.status(201).json({
  success: true,
  message: "Заказ отправлен"
});
} catch (error) {
console.error("Order error:", error);
return res.status(500).json({
error: "Не удалось отправить заказ"
});
}
});

app.listen(PORT, "0.0.0.0", () => {
console.log(BUILDLY API listening on ${PORT});
});
