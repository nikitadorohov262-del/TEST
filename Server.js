import { rateLimit } from 'express-rate-limit';
import express from 'express';
import cors from 'cors';
import 'dotenv/config'
const app = express()
app.use(cors({origin: 'http://localhost:5173'}))
app.use(express.json())
app.get('/api/test',(req, res) => (res.json({ status: 'ok' })))

const summarizerLimiter = rateLimit({
  windowMs: 60 * 1000, // окно времени в миллисекундах: 60 * 1000 = 1 минута
  limit: 10,           // максимум 10 запросов с одного IP за эту минуту
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Слишком много запросов. Подождите минуту и попробуйте снова.',
  },
});

app.post('/api/summarize', summarizerLimiter, async (req, res) => {
  const { text } = (req.body || {})

  const trimmedText = text.trim()

  if(typeof text !== "string"){
    return res.status(400).json({error: "Неверный формат запроса, введите текст!"})
  } 
  
  if (!text || trimmedText === '') { 
    return res.status(400).json({ error: 'Сначала введите текст разговора!' });
  } 

  const hasLetters = /[а-яА-ЯёЁa-zA-Z]/.test(text)

  if(!hasLetters){
    return res.status(400).json({ error: 'Запрос не может состоять только из цифр! Переформулируйте запрос.' });
  }
  
  if ( text.length > 15000){
    return res.status(400).json({ error: 'Превышен лимит запроса, макимум 15 000 символов!' });
  }

  if ( trimmedText.length < 10){
    return res.status(400).json({ error: 'Слишком короткий запрос, менее 10 символов!' });
  }
  
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.API_KEY}`
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object"},
        messages: [{
          role: "system",
          content: `Ты получишь расшифровку встречи, твоя задача кратко резюмировать расшифровку, выписать участников их задачи и ответственность.
          Ответ в формате JSON, никакого лишнего текста, ничего кроме объекта JSON и ответ строго на русском. {"summary": "Сюда краткое резюме встречи", "tasks": [{"title": "Сюда суть задачи", "assignee": "Сюда ответственного"}]}
          Если задач нет, то массив объектов "tasks" возвращать пустым а в ответе сообщать об отсутствии задач, если ответственный не указан, то писать - Не назначен`
        },
        {
          role: "user",
          content: text
        }]
      })
    })
    if (!response.ok){
      throw new Error("Ошибка сервера: " + response.status)
    }
    const data = await response.json();
    const done = data.choices?.[0]?.message?.content

    if (!done){
      return res.status(502).json({error: "Агент ничего не вернул. Попрбуйте еще раз"})
    }
    const parsed = JSON.parse(done)
    
    if ( !parsed || typeof parsed.summary !== "string" || !Array.isArray(parsed.tasks)){
    return res.status(502).json({ error: 'Ошибка, агент вернул неверный ответ, переформулируйте запрос или попробуйте еще раз' })}

    res.json(parsed);
  } catch (err) {
    console.error(err); return res.status(500).json({error: 'Ошибка сервера'})
  }
})
app.listen(3001, () => console.log('http://localhost:3001')) 
