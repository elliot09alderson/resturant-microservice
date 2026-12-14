export default function Banner() {
  return (
    <section className="banner">
      <div className="banner-copy">
        <p className="banner-brand">Quickbite</p>
        <h1>Flavor<br />Frenzy!</h1>
        <a href="#products">Order now</a>
        <p className="banner-info">12 Market Road · Delivered hot</p>
      </div>
      <img src="/food/salmon.png" alt="Grilled salmon on a plate" />
    </section>
  );
}
