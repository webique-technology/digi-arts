"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation } from "swiper/modules";
import { IoMdArrowBack, IoMdArrowForward } from "react-icons/io";
import { FaPlay } from "react-icons/fa";
import { SITE_INFO } from "@/data/site";
import "swiper/css";
import "swiper/css/navigation";

const PLAY_BADGE = {
  position: "absolute",
  top: "50%",
  left: "50%",
  width: 52,
  height: 52,
  display: "grid",
  placeItems: "center",
  paddingLeft: 3,
  borderRadius: "50%",
  background: "rgb(0 0 0 / 55%)",
  color: "#fff",
  fontSize: 18,
  transform: "translate(-50%, -50%)",
  pointerEvents: "none",
};

const thumbnailOf = (v) => v.thumbnail || `https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`;

export default function TrendingVideos({ videos = [] }) {
  const swiperRef = useRef(null);
  const [activeVideo, setActiveVideo] = useState(null);

  useEffect(() => {
    if (!activeVideo) return undefined;
    const onKey = (e) => e.key === "Escape" && setActiveVideo(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeVideo]);

  const items = videos.filter((v) => v?.youtube_id);
  if (!items.length) return null;

  return (
    <section className="instagram-section collection__banner section-padding">
      <div className="container">
        <div className="instagram-section__header title-row-margin">
          <div>
            <h2 className="shop-category__title fp-heading text-start">
              Trending Now on <span>YouTube</span>
            </h2>
          </div>

          <div className="instagram-section__actions">
            {SITE_INFO.youtube && (
              <a
                href={SITE_INFO.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="instagram-section__follow"
              >
                Subscribe on YouTube <span aria-hidden="true">↗</span>
              </a>
            )}

            <div className="instagram-carousel-controls">
              <button
                type="button"
                aria-label="Previous videos"
                onClick={() => swiperRef.current?.slidePrev()}
              >
                <IoMdArrowBack />
              </button>

              <button
                type="button"
                aria-label="Next videos"
                onClick={() => swiperRef.current?.slideNext()}
              >
                <IoMdArrowForward />
              </button>
            </div>
          </div>
        </div>

        <Swiper
          modules={[Navigation]}
          onBeforeInit={(swiper) => {
            swiperRef.current = swiper;
          }}
          loop={items.length > 5}
          grabCursor
          simulateTouch
          touchEventsTarget="container"
          preventClicks={false}
          preventClicksPropagation={false}
          edgeSwipeDetection
          touchStartPreventDefault={false}
          spaceBetween={16}
          slidesPerView={2}
          breakpoints={{
            480: { slidesPerView: 2, spaceBetween: 16 },
            768: { slidesPerView: 3, spaceBetween: 20 },
            1024: { slidesPerView: 4, spaceBetween: 24 },
            1280: { slidesPerView: 5, spaceBetween: 24 },
          }}
          className="insta"
        >
          {items.map((item) => {
            const label = item.title || "YouTube Short";

            return (
              <SwiperSlide key={item.id} className="insta__slide">
                <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
                  <div className="insta__item">
                    <img
                      className="insta__media"
                      src={thumbnailOf(item)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                    <span style={PLAY_BADGE} aria-hidden="true">
                      <FaPlay />
                    </span>

                    <button
                      type="button"
                      className="insta__click-layer"
                      aria-label={`Play ${label}`}
                      title={item.title || undefined}
                      onClick={() => setActiveVideo(item)}
                    />
                  </div>

                  {item.product?.slug && (
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="instagram-section__follow"
                      title={item.product.title}
                    >
                      Shop this product <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
              </SwiperSlide>
            );
          })}
        </Swiper>

        {activeVideo && (
          <div
            className="youtube__modal"
            onClick={() => setActiveVideo(null)}
          >
            <button
              type="button"
              className="youtube__close"
              onClick={() => setActiveVideo(null)}
              aria-label="Close video"
            >
              ×
            </button>

            <div
              className="youtube__modal-content"
              onClick={(event) => event.stopPropagation()}
            >
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtube_id}?autoplay=1`}
                title={activeVideo.title || "YouTube Short"}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
