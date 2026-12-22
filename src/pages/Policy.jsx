import PageHero from '../components/PageHero';

const pages = {
  privacy: ['Privacy Policy', 'We use your name, phone and address only to handle your orders and bookings.'],
  terms: ['Terms of Service', 'Orders and bulk bookings are confirmed only after Royal Spice accepts them.'],
  refund: ['Refund Policy', 'For a refund request, contact us with your order number at hello@royalspice.com.']
};

export default function Policy({ type }) {
  const [title, text] = pages[type];
  return (
    <>
      <PageHero title={title} sub="Royal Spice" />
      <p className="mx-auto max-w-2xl px-5 py-14 text-white/80">{text}</p>
    </>
  );
}
