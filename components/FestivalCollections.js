'use client';

import Link from 'next/link';
import Image from 'next/image';
import { imageUrl } from '@/lib/api';
import { srcSet } from '@/lib/images';
import ResponsiveImage from './ResponsiveImage';

const festivals = [
  {
    name: 'Diwali Festival',
    image: '/images/offer-1.webp',
    href: '/products?category=diwali-festival',
    className: 'festival-card--diwali',
    label: 'FESTIVE FAVOURITES',
  },
  {
    name: 'Ganesh Festival',
    image: '/images/offer-2.webp',
    href: '/products?category=ganesh-festival',
    className: 'festival-card--ganesh',
    label: 'MADE FOR CELEBRATIONS',
  },
  {
    name: 'Christmas Collection',
    image: '/images/offer-3.webp',
    href: '/products?category=christmas-day',
    className: 'festival-card--christmas',
    label: 'GIFTING SEASON',
  },
];

const fromBanner = (b) => ({
  id: b.id,
  name: b.title,
  label: b.subtitle,
  href: b.link_url || '/products',
  alt: b.alt_text || b.title || 'Promotion',
  cta: b.cta_label,
  showText: b.show_text !== false,
  banner: b,
});

const coverStyle = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

function CardImage({ card, sizes }) {
  const b = card.banner;
  if (!b) {
    return (
      <Image
        src={card.image}
        alt={card.name}
        fill
        priority={false}
        sizes={sizes}
        className="festival-card__image"
      />
    );
  }
  return (
    <picture>
      {b.image_mobile && (
        <source
          media="(max-width: 767px)"
          srcSet={srcSet(b.image_mobile_variants) || imageUrl(b.image_mobile)}
          sizes="100vw"
        />
      )}
      <ResponsiveImage
        className="festival-card__image"
        src={b.image_desktop}
        variants={b.image_desktop_variants}
        sizes={sizes}
        alt={card.alt}
        loading="lazy"
        style={coverStyle}
      />
    </picture>
  );
}

function CardContent({ card }) {
  return (
    <div className={`festival-card__content${card.showText ? '' : ' d-none'}`}>
      {card.label && <span className="festival-card__label">{card.label}</span>}
      <h3>{card.name}</h3>
      <span className="hero__cta width-btn">
        {card.cta || 'Explore Collection'}
        <span className="hero__cta-icon" aria-hidden="true">↗</span>
      </span>
    </div>
  );
}

export default function FestivalCollections({ banners = [] }) {
  const cards = banners.length ? banners.map(fromBanner) : festivals;
  const [featured, ...secondary] = cards;

  return (
    <section className="festival-collections py-5 mb-4">
      <div className="container">
        <div
          className="festival-collections__grid"
          style={secondary.length ? undefined : { gridTemplateColumns: '1fr' }}
        >
          <Link
            href={featured.href}
            className={`festival-card festival-card--featured ${featured.className || ''}`}
            aria-label={featured.showText ? undefined : featured.alt}
          >
            <CardImage card={featured} sizes="(max-width: 767px) 100vw, 58vw" />
            <div className="festival-card__overlay" />
            <CardContent card={featured} />
          </Link>

          {secondary.length > 0 && (
            <div
              className="festival-collections__side"
              style={secondary.length === 1 ? { gridTemplateRows: '1fr' } : undefined}
            >
              {secondary.map((festival) => (
                <Link
                  href={festival.href}
                  key={festival.id || festival.name}
                  className={`festival-card ${festival.className || ''}`}
                  aria-label={festival.showText ? undefined : festival.alt}
                >
                  <CardImage card={festival} sizes="(max-width: 767px) 100vw, 38vw" />
                  <div className="festival-card__overlay" />
                  <CardContent card={festival} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
