import { Footer, Header } from '@/components/Chrome'
import { RequestForm } from '@/components/RequestForm'
import { RoomView } from '@/components/RoomView'
import { COLOR } from '@/content/rooms'

export function StartPage() {
  return (
    <div className="page page--start" style={{ '--accent': COLOR.amber } as React.CSSProperties}>
      <Header />
      <main>
        <RoomView room="start" />
        <section className="desk-card" aria-labelledby="h-start">
          <h1 id="h-start">Tell us what you want to build.</h1>
          <p>A few details are enough to start the conversation.</p>
          <RequestForm />
        </section>
      </main>
      <Footer />
    </div>
  )
}
