
const StickyWhatsApp = () => {
  const phoneNumber = "919822831883";
  const message = "Hello, I would like to know more about your products.";

  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={whatsappUrl}
      className="sticky-whatsapp"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
    >
      <span className="sticky-whatsapp__icon">
        <svg
          viewBox="0 0 32 32"
          width="27"
          height="27"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M16.02 3C8.85 3 3.02 8.79 3.02 15.92c0 2.28.6 4.5 1.74 6.46L3 29l6.82-1.78a13.1 13.1 0 0 0 6.2 1.56h.01c7.16 0 13-5.8 13-12.93A12.85 12.85 0 0 0 16.02 3Zm0 23.58c-1.93 0-3.82-.52-5.46-1.5l-.39-.23-4.05 1.06 1.08-3.93-.25-.4a10.6 10.6 0 0 1-1.63-5.66c0-5.9 4.83-10.7 10.72-10.7 2.86 0 5.55 1.11 7.57 3.13a10.58 10.58 0 0 1 3.14 7.56c0 5.9-4.82 10.67-10.73 10.67Zm5.89-8.01c-.32-.16-1.9-.94-2.2-1.05-.3-.1-.51-.16-.73.16-.22.32-.83 1.05-1.02 1.27-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.6-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.49.14-.65.15-.14.32-.38.48-.56.16-.19.21-.32.32-.54.11-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.22 0-.56.08-.86.4-.3.32-1.13 1.1-1.13 2.68 0 1.59 1.16 3.12 1.32 3.34.16.21 2.28 3.48 5.53 4.88.77.33 1.37.53 1.84.68.77.24 1.47.2 2.02.12.62-.09 1.9-.78 2.17-1.53.27-.75.27-1.4.19-1.53-.08-.14-.3-.22-.62-.38Z" />
        </svg>
      </span>
    </a>
  );
};

export default StickyWhatsApp;
