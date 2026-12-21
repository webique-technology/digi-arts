"use client";

import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, A11y, Autoplay } from "swiper/modules";
import { IoMdArrowBack, IoMdArrowForward } from "react-icons/io";
import { smallImage } from "@/lib/images";
// Swiper core styles
import "swiper/css";
import "swiper/css/navigation";

const CATEGORIES = [
  {
    label: "Ganesh Festival",
    image: "/images/ganesh-festival-digiart.webp",
    href: "/products?category=ganesh-festival",
  },
  {
    label: "Diwali Festival",
    image: "/images/diwali-digiart.webp",
    href: "/products?category=diwali-festival",
  },
  {
    label: "Independence Day",
    image: "/images/independence-day-digiart.webp",
    href: "/products?category=independence-day",
  },
  {
    label: "Makar Sankranti",
    image: "/images/makar-sankranti-digiart.webp",
    href: "/products?category=makar-sankranti",
  },
  {
    label: "Gift Packaging",
    image: "/images/pakaging-box-digiart.webp",
    href: "/products?category=gift-packaging",
  },
  {
    label: "Christmas Festival",
    image: "/images/christmas-banner-digiart.webp",
    href: "/products?category=christmas-festival",
  },
  {
    label: "Holi Festival",
    image: "/images/holi-digiart.webp",
    href: "/products?category=holi-festival",
  },
  {
    label: "Valentine Day",
    image: "/images/valentine-day-digiart.webp",
    href: "/products?category=valentine-day",
  },
  {
    label: "Decorative Wax Candle",
    image: "/images/decorative-wax-candle-digiart.jpg",
    href: "/products?category=decorative-wax-candle",
  },
];

export default function ShopByCategory({ items = CATEGORIES }) {
  const prevRef = useRef(null);
  const nextRef = useRef(null);

  return (
    <section className="shop-category section-padding pb-0">
      <div className="container position-relative">
        <div className="shop-category__header title-row-margin d-flex justify-content-between align-items-center">
          <h2 className="shop-category__title mb-0">
            Shop by <span>Category</span>    

          </h2>

          
          
          <div className="best-sellers__actions ms-auto me-2">
            <Link href="/products" className="best-sellers__view-all">
              View All
            </Link>
          </div>
          {/* Navigation Controls */}
          <div className="shop-category__navigation d-flex gap-2">
            <button
              ref={prevRef}
              type="button"
              className="shop-category__nav-btn"
              aria-label="Previous categories"
            >
              <IoMdArrowBack />
            </button>
            <button
              ref={nextRef}
              type="button"
              className="shop-category__nav-btn"
              aria-label="Next categories"
            >
               <IoMdArrowForward />
            </button>
          </div>
        </div>

        {/* Swiper Container */}
        <Swiper
          modules={[Navigation, A11y]}
          spaceBetween={20}
          slidesPerView={3.5}
          loop={true} // Enables infinite loop
          speed={800} // Transition slide speed in ms
          navigation={{
            prevEl: prevRef.current,
            nextEl: nextRef.current,
          }}
          autoplay={{
            delay: 3000, // Time between slides (3 seconds)
            disableOnInteraction: false, // Keeps autoplay running after touch/click
            pauseOnMouseEnter: true, // Pauses autoplay when mouse hovers over slider
          }}
          onBeforeInit={(swiper) => {
            swiper.params.navigation.prevEl = prevRef.current;
            swiper.params.navigation.nextEl = nextRef.current;
          }}
          breakpoints={{
            576: {
              slidesPerView: 4.5,
              spaceBetween: 20,
            },
            768: {
              slidesPerView: 5.5,
              spaceBetween: 24,
            },
            992: {
              slidesPerView: 5.5,
              spaceBetween: 24,
            },
            1200: {
              slidesPerView: 6,
              spaceBetween: 28,
            },
          }}
          className="shop-category__swiper"
        >
          {items.map((category) => (
            <SwiperSlide key={category.href} className="shop-category__slide">
              <Link href={category.href} className="category-item">
                <div className="category-item__image-wrap">
                  <div className="category-item__image">
                    <Image
                      src={smallImage(category.image, category.variants)}
                      unoptimized={Boolean(category.variants)}
                      alt={category.label}
                      fill
                      sizes="(max-width: 575px) 28vw, (max-width: 991px) 22vw, 150px"
                    />
                  </div>
                  <span className="category-item__arrow" aria-hidden="true">
                    &#8599;
                  </span>
                </div>
                <p className="category-item__name">{category.label}</p>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
}
