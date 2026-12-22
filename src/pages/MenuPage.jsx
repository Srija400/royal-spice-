
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { menu } from '../data/data';
import { useCart } from '../context/CartContext';

// Additional Fast Food dishes with unique existing images
const extraFastFood = [
  {
    id: 201,
    name: 'Classic Chicken Burger',
    price: 220,
    cat: 'Burgers',
    fast: true,
    img: '/images/chicken-burger.jpg',
    desc: 'Juicy chicken patty with fresh lettuce and special sauce.'
  },
  {
    id: 202,
    name: 'Royal Special Burger',
    price: 190,
    cat: 'Burgers',
    fast: true,
    img: '/images/burger.jpg',
    desc: 'A delicious burger loaded with fresh ingredients.'
  },
  {
    id: 203,
    name: 'Chicken Pizza',
    price: 320,
    cat: 'Pizza',
    fast: true,
    img: '/images/chicken-pizza.jpg',
    desc: 'Chicken toppings with melted cheese and rich flavour.'
  },
  {
    id: 204,
    name: 'Paneer Pizza',
    price: 280,
    cat: 'Pizza',
    fast: true,
    img: '/images/paneer-pizza.jpg',
    desc: 'Soft paneer cubes with cheese and fresh toppings.'
  },
  {
    id: 205,
    name: 'Chicken Sandwich',
    price: 180,
    cat: 'Sandwiches',
    fast: true,
    img: '/images/chicken-sandwich.jpg',
    desc: 'Toasted bread filled with delicious chicken.'
  },
  {
    id: 206,
    name: 'Veg Sandwich',
    price: 130,
    cat: 'Sandwiches',
    fast: true,
    img: '/images/veg-sandwich.jpg',
    desc: 'Fresh vegetables layered between toasted bread.'
  },
  {
    id: 207,
    name: 'Veg Noodles',
    price: 160,
    cat: 'Noodles',
    fast: true,
    img: '/images/veg-noodles.jpg',
    desc: 'Wok-tossed noodles with fresh vegetables.'
  },
  {
    id: 208,
    name: 'Chicken Noodles',
    price: 210,
    cat: 'Noodles',
    fast: true,
    img: '/images/chicken-noodles.jpg',
    desc: 'Hot noodles tossed with chicken and vegetables.'
  },
  {
    id: 209,
    name: 'Egg Noodles',
    price: 180,
    cat: 'Noodles',
    fast: true,
    img: '/images/egg-noodles.jpg',
    desc: 'Delicious noodles cooked with egg and spices.'
  },
  {
    id: 210,
    name: 'Schezwan Noodles',
    price: 190,
    cat: 'Noodles',
    fast: true,
    img: '/images/schezwan-noodles.jpg',
    desc: 'Spicy Schezwan noodles with a delicious flavour.'
  },
  {
    id: 211,
    name: 'Veg Fried Rice',
    price: 150,
    cat: 'Fried Rice',
    fast: true,
    img: '/images/veg-fried-rice.jpg',
    desc: 'Classic fried rice with fresh vegetables.'
  },
  {
    id: 212,
    name: 'Egg Fried Rice',
    price: 180,
    cat: 'Fried Rice',
    fast: true,
    img: '/images/egg-fried-rice.jpg',
    desc: 'Wok-fried rice with egg and fresh vegetables.'
  },
  {
    id: 213,
    name: 'Schezwan Fried Rice',
    price: 200,
    cat: 'Fried Rice',
    fast: true,
    img: '/images/schezwan-fried-rice.jpg',
    desc: 'Spicy Schezwan rice tossed with vegetables.'
  },
  {
    id: 214,
    name: 'Gobi Manchurian',
    price: 170,
    cat: 'Starters',
    fast: true,
    img: '/images/gobi-manchurian.jpg',
    desc: 'Crispy cauliflower tossed in Manchurian sauce.'
  },
  {
    id: 215,
    name: 'Chicken 65',
    price: 220,
    cat: 'Starters',
    fast: true,
    img: '/images/chicken-65.jpg',
    desc: 'Spicy crispy chicken prepared with special masala.'
  },
  {
    id: 216,
    name: 'Chicken Lollipop',
    price: 240,
    cat: 'Starters',
    fast: true,
    img: '/images/chicken-lollipop.jpg',
    desc: 'Crispy chicken lollipops with spicy seasoning.'
  }
];

export default function MenuPage({ title, sub, fast }) {
  const { add } = useCart();
  const [params] = useSearchParams();

  const [cat, setCat] = useState(params.get('cat') || 'All');

  useEffect(() => {
    setCat(params.get('cat') || 'All');
  }, [params]);

  const fastItems = [
    ...menu.filter(m => m.fast),
    ...extraFastFood
  ];

  const list = fast ? fastItems : menu;

  // Remove the Fast Food category tab
  const cats = [
    'All',
    ...new Set(list.map(m => m.cat).filter(c => c !== 'Fast Food'))
  ];

  const shown = list.filter(
    m => cat === 'All' || m.cat === cat
  );

  return (
    <>
      {!fast && (
        <PageHero
          title={title}
          sub={sub}
        />
      )}

      <section className="mx-auto max-w-9xl px-8 pt-36 pb-14">

        {fast && (
          <div className="mb-10 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-gold-400">
              Royal Spice Special
            </p>

            <h2 className="mt-3 text-3xl font-bold text-gold-400 md:text-5xl">
              Explore Our Fast Food
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-white/60">
              From juicy burgers and cheesy pizzas to delicious
              noodles, fried rice and crispy starters, enjoy
              your favourite bites at Royal Spice.
            </p>
          </div>
        )}

        {/* CATEGORY FILTERS */}
        <div className="mb-10 flex flex-wrap justify-center gap-3">
          {cats.map(c => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition-all duration-300 ${
                cat === c
                  ? 'border-gold-500 bg-gold-500 text-navy-900'
                  : 'border-gold-500/40 text-gold-400 hover:bg-gold-500/10'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* FOOD ITEMS */}
        {shown.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

            {shown.map(m => (
              <div
                key={m.id}
                className="card group overflow-hidden transition-all duration-300 hover:-translate-y-2"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={m.img}
                    alt={m.name}
                    loading="lazy"
                    className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    onError={e => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />

                  <span className="absolute left-3 top-3 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-gold-400">
                    {m.cat}
                  </span>
                </div>

                <div className="p-5">
                  <h3 className="font-bold text-gold-400">
                    {m.name}
                  </h3>

                  <p className="mt-2 min-h-10 text-sm text-white/60">
                    {m.desc}
                  </p>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-lg font-bold text-white">
                      ₹{m.price}
                    </span>

                    <button
                      onClick={() => add(m)}
                      className="btn-gold !px-5 !py-2 text-sm"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}

          </div>
        ) : (
          <div className="py-16 text-center">
            <h3 className="text-xl font-bold text-gold-400">
              No dishes found
            </h3>

            <p className="mt-2 text-white/60">
              Please select another category.
            </p>
          </div>
        )}

      </section>
    </>
  );
}
