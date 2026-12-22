export const IMG = {
  hero: '/images/restaurant-story.jpg', a1: '/images/chicken-biryani.jpg',
  a2: '/images/paneer-butter-masala.jpg', a3: '/images/veg-meals.jpg', a4: '/images/veg-pizza.jpg',
}
export const menu = [
  { id: 101, name: 'Royal Dum Biryani', price: 320, cat: 'Main Course', img: '/images/chicken-biryani.jpg', sig: true, desc: 'Slow-cooked basmati with saffron and tender meat.' },
  { id: 102, name: 'Chettinad Pepper Chicken', price: 280, cat: 'Main Course', img: '/images/chicken-curry.jpg', sig: true, desc: 'Fiery roast of freshly ground Chettinad spices.' },
  { id: 103, name: 'Paneer Butter Masala', price: 240, cat: 'Main Course', img: '/images/paneer-butter-masala.jpg', sig: true, desc: 'Creamy tomato gravy with soft paneer cubes.' },
  { id: 104, name: 'Ghee Podi Dosa', price: 110, cat: 'Tiffin', img: '/images/veg-meals.jpg', desc: 'Crisp South Indian tiffin with traditional sides.' },
  { id: 105, name: 'Mini Tiffin Platter', price: 160, cat: 'Tiffin', img: '/images/veg-meals.jpg', desc: 'A traditional South Indian platter.' },
  { id: 106, name: 'Gold Burger', price: 190, cat: 'Fast Food', fast: true, img: '/images/veg-burger.jpg', desc: 'Double patty, cheese and house sauce.' },
  { id: 107, name: 'Peri Peri Fries', price: 120, cat: 'Fast Food', fast: true, img: '/images/french-fries.jpg', desc: 'Crispy fries tossed in peri peri.' },
  { id: 108, name: 'Chicken Fried Rice', price: 210, cat: 'Fast Food', fast: true, img: '/images/chicken-fried-rice.jpg', desc: 'Wok-tossed rice with chicken and veggies.' },
  { id: 109, name: 'Chilli Paneer Wrap', price: 140, cat: 'Fast Food', fast: true, img: '/images/paneer-tikka.jpg', desc: 'Spicy paneer with fresh vegetables.' },
  { id: 110, name: 'Fresh Orange Juice', price: 80, cat: 'Beverages', img: '/images/fresh-orange-juice.jpg', desc: 'Freshly squeezed orange juice.' },
  { id: 111, name: 'Cold Coffee', price: 100, cat: 'Beverages', img: '/images/cold-coffee.jpg', desc: 'Chilled creamy cold coffee.' },
]
export const branches = [
  { name: 'Madurai - Anna Nagar', addr: '12, Main Road, Anna Nagar, Madurai', phone: '+91 98765 43210', time: '7 AM - 11 PM' },
  { name: 'Chennai - T. Nagar', addr: '45, Usman Road, T. Nagar, Chennai', phone: '+91 98765 43211', time: '7 AM - 11 PM' },
  { name: 'Coimbatore - RS Puram', addr: '8, DB Road, RS Puram, Coimbatore', phone: '+91 98765 43212', time: '8 AM - 11 PM' },
  { name: 'Trichy - Thillai Nagar', addr: '21, 10th Cross, Thillai Nagar, Trichy', phone: '+91 98765 43213', time: '8 AM - 10:30 PM' },
]
export const testimonials = [
  { name: 'Karthik R.', text: 'The biryani tastes like a family feast. Service is warm and the dining hall is stunning.', stars: 5 },
  { name: 'Meena S.', text: 'We hosted a 150-guest function through bulk orders. Everything arrived hot and on time.', stars: 5 },
  { name: 'Arun Kumar', text: 'Best Chettinad chicken in town. Ordering online was quick and easy.', stars: 4 },
  { name: 'Divya P.', text: 'Elegant ambience, polite staff and a dessert menu worth saving room for.', stars: 5 },
]
export const slides = [
  { img: '/images/restaurant-story.jpg', k: 'Welcome to Royal Spice', h: 'A royal feast for every occasion', p: 'Handcrafted South Indian classics in an ambience made for celebration.', to: '/order', cta: 'Order Online' },
  { img: '/images/chicken-biryani.jpg', k: 'Our Signature', h: 'Dum biryani, slow cooked to perfection', p: 'Saffron, aged basmati and tender meat, sealed and simmered for hours.', to: '/order', cta: 'Taste the Biryani' },
  { img: '/images/paneer-butter-masala.jpg', k: 'Freshly Prepared', h: 'Authentic flavours, made with care', p: 'Explore delicious favourites prepared fresh for every guest.', to: '/menu', cta: 'Explore Menu' },
  { img: '/images/veg-pizza.jpg', k: 'Fast Food', h: 'Quick bites with a premium taste', p: 'Burgers, wraps, fries and fried rice, ready in minutes.', to: '/fast-food', cta: 'Order Fast Food' },
]
export const messages = [
  'Welcome to Royal Spice, where every guest is family', 'Fresh food, made with love and served with a smile',
  'Your happiness is our best recipe', 'Celebrate every moment with us', 'Quality and hygiene are our promise to you', 'Thank you for 25 years of love and trust',
]
export const navMenu = [
  { label: 'Home', to: '/', align: 'left', blurb: ['Explore Royal Spice', 'Signature dishes, ambience, offers and more, all on one page.'], items: [
    ['Signature Dishes', 'Our most loved recipes', '/#signature'], ['Special Offers', "Today's deals for you", '/#offers'], ['Hotel Ambience', 'Dine in royal style', '/#story'], ['Our Menu', 'Browse by category', '/menu'], ['Our Branches', '4 cities, one taste', '/#branches'], ['Guest Reviews', 'What guests say', '/#testimonials'] ] },
  { label: 'Online Order', to: '/order', align: 'center', blurb: ['Free delivery above ₹499', 'Hot and fresh to your door in 30 to 45 minutes.'], items: [['Main Course', 'Biryani, curries and gravies', '/order?cat=Main Course'], ['Tiffin', 'Dosa, idli and platters', '/order?cat=Tiffin'], ['Desserts', 'Falooda, jamun and more', '/order?cat=Desserts'], ['Track Orders', 'See your order status', '/my-orders'] ] },
  { label: 'Fast Food', to: '/fast-food', align: 'center', blurb: ['Ready in 15 minutes', 'Quick bites without compromising on quality.'], items: [['Burgers', 'Double patty gold burger', '/menu/burger'], ['Fries and Snacks', 'Peri peri and more', '/fast-food'], ['Rice and Noodles', 'Wok-tossed favourites', '/menu/fried-rice'], ['Wraps', 'Toasted and spicy', '/menu/sandwich'] ] },
  { label: 'Bulk Orders', to: '/bulk-orders', align: 'center', blurb: ['Free tasting', 'Get a free tasting for events above 200 guests.'], items: [['Weddings', 'Full multi-course catering', '/bulk-orders'], ['Corporate Events', 'Lunch boxes and buffets', '/bulk-orders'], ['Birthday Parties', 'Custom cakes and menus', '/bulk-orders'], ['Temple Functions', 'Pure vegetarian feasts', '/bulk-orders'] ] },
  { label: 'Contact Us', to: '/contact', align: 'right', blurb: ['Call us anytime', '+91 98765 43210 | hello@royalspice.com'], items: [['Our Branches', 'Addresses and timings', '/#branches'], ['Book a Table', 'Reserve your seat', '/contact'], ['Give Feedback', 'Tell us about your visit', '/contact#feedback'], ['Send a Message', 'We reply within a day', '/contact'] ] },
]
