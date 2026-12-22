export default function PageHero({ title, sub }) {
  return (
    <section className="bg-gradient-to-b from-navy-700 to-navy-900 px-5 pb-14 pt-40 text-center">
      <h1 className="gold-text animate-fadeUp text-4xl font-bold md:text-5xl">{title}</h1>
      <p className="mx-auto mt-3 max-w-xl text-white/70">{sub}</p>
    </section>
  )
}
