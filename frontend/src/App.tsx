import { SummarizePage } from './features/summarize/SummarizePage'
import { ThemeToggle } from './ThemeToggle'

function App() {
  return (
    <>
      <ThemeToggle />
      <div className="min-h-dvh bg-canvas text-ink">
        <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-6 sm:px-6 sm:py-10">
          <SummarizePage />
        </main>
      </div>
    </>
  )
}

export default App
