export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Метод не поддерживается' });
  }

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
          content: `Ты получишь расшифровку встречи, твоя задача кратко резюмировать расшифровку, и записать текст расшифровки в "summary", но ответсвенных и задачи туда не заноси их отдельно.
          Ответ в формате JSON, никакого лишнего текста, ничего кроме объекта JSON и ответ строго на русском. {"summary": "Сюда краткое резюме встречи", "tasks": [{"title": "Сюда суть задачи", "assignee": "Сюда ответственного"}]}
          Если задач нет, то массив объектов "tasks" возвращать пустым, если ответственный за задачей не указан, то оставляй assignee - "".`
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
}