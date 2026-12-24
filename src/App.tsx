import { useState } from 'react'
import "./App.css"
interface Task{
  title: string,
  assignee: string
}

interface SummaryResult{
  summary: string,
  tasks: Task[]
}

function App() {
  const [result, setResult] = useState<SummaryResult | null>(null)
  const [ask, setAsk] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [trouble, setTrouble] = useState("")
  
  
  async function handleSend(){
    setResult(null)
    setTrouble("")
    if (ask.trim() === ""){
      setTrouble("Сначала напишите запрос!")
      return
    }
    setIsLoading(true)
    try{
      const res = await fetch('/api/summarize', {
      method: "POST",
      headers: {
      "Content-Type": "application/json"
      },
      body: JSON.stringify({text: ask})
      })

      if(!res.ok){
        const errData = await res.json().catch(() => ({}))
        
        let message = ""

        if (errData.error){
          message = `${errData.error} (статус ${res.status})`
        } else {
          message = `Ошибка сервер ${res.status}`
        }

        throw new Error(message)
      }

      const data: SummaryResult = await res.json()
      setAsk("")
      setResult(data)
    }catch(err){
     if(err instanceof Error && err.message){
      setTrouble(err.message)
     } else {
      setTrouble("Произошла неизвестная ошибка!")}

     if (err instanceof Error && err.message === "Failed to fetch") {
      setTrouble("Ошибка, не удалось подключиться к серверу! Повторите запрос или попробуйте еще раз.")
     }
    
    }finally{
      setIsLoading(false)
    }
  }
  
  return(
    <div className="all">
      <h1 className="head">Авто-конспектирование</h1>
      <div className="out">
        {isLoading && !trouble &&(
          <p className="fade-in">Подождите, пожалуйста, идет загрузка
            <span className="dot">.</span>
            <span className="dot">.</span>
            <span className="dot">.</span>
          </p>
        )}

        {!isLoading && !trouble && !result && (
          <div>
            <h2 className="fade-in">Приветствуем вас!</h2>
          </div>
        )}

        {!isLoading && result !== null && !trouble &&(
          <div>
            <h2 className="fade-in">Ваш ответ</h2>
            
            <h3>Резюме встречи: </h3>

            <p className="fade-in">{result.summary}</p>

            { result.tasks.length > 0 ? (
              <div>
                <h3>Задачи: </h3>
                <ul className="fade-in">
                  {result.tasks.map((task, index) =>(
                    <li className="fade-in" key={index} style={{ animationDelay: `${index * 0.1}s` }}>
                      <strong>{task.title}</strong> {task.assignee !== "" ? (`- ${task.assignee}`) : ("")}
                    </li>
                  ))}
                </ul>
             </div>
            ): <div><h3>Задач нет</h3></div>}
          </div>      
        )}

        {trouble &&(<h2 className="fade-in">{trouble}</h2>)}
      </div>
      
      <div className="in">
        <textarea className="text" disabled={isLoading} placeholder="Текст вставьте сюда"
        value={ask}
        onChange={(e) => setAsk(e.target.value)}></textarea>
        
        <button className="button" disabled={isLoading} onClick={handleSend}>{isLoading ? "Обработка..." : "Получить резюме"}</button>
      </div>
    </div>
  )
  
}

export default App
