import { ReactNode } from "react";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0a0b0b]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a href="https://maxima-consulting.ru/" className="flex items-center gap-2 text-sm">
            <img
              src="https://maxima-consulting.ru/assets/logo-maxima.png?v=20261130"
              alt=""
              width={28}
              height={28}
            />
            <span>
              maxima <b>consulting</b>
            </span>
          </a>
          <nav className="hidden md:flex gap-6 text-sm text-[#bfc2ba]">
            <a href="https://maxima-consulting.ru/uslugi" className="hover:text-white">
              Услуги
            </a>
            <a href="https://maxima-consulting.ru/gajdy" className="hover:text-white">
              Гайды
            </a>
            <a href="/blog/" className="text-white font-medium">Статьи</a>
            <a href="https://maxima-consulting.ru/#contact" className="hover:text-white">
              Контакты
            </a>
          </nav>
          <a
            href="https://maxima-consulting.ru/#contact"
            className="text-xs md:text-sm rounded-md bg-[#0f766e] px-3 py-2 cta-teal hover:bg-[#115e59]"
          >
            Записаться
          </a>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">{children}</main>
      <footer className="border-t border-white/10 py-8 text-center text-xs text-[#8b929c]">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://t.me/maxima_cfo"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-[#bfc2ba] hover:border-teal-400/40 hover:text-teal-300"
            aria-label="TG — Telegram-канал @maxima-cfo"
            title="Telegram-канал @maxima-cfo"
          >
            <span className="text-[10px] font-bold">TG</span>
          </a>
          <a
            href="https://max.ru/se14042176_biz"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-[#bfc2ba] hover:border-teal-400/40 hover:text-teal-300"
            aria-label="Канал maxima consulting в MAX"
            title="Канал в MAX"
          >
            <span className="text-[9px] font-bold">MAX</span>
          </a>
          <a
            href="https://t.me/maxima_com"
            className="hover:text-teal-300"
            target="_blank"
            rel="noopener noreferrer"
          >
            @maxima_com
          </a>
        </div>
        <p>
          © maxima consulting ·{" "}
          <a href="https://maxima-consulting.ru/nda.html" className="hover:text-teal-300">
            NDA
          </a>
          {" · "}
          <a href="https://maxima-consulting.ru/privacy" className="hover:text-teal-300">
            Политика ПД
          </a>
        </p>
        <p className="mx-auto mt-3 max-w-xl text-[11px] leading-snug text-[#8b929c]">
          Указанные цены не являются офертой и носят ознакомительный характер.
        </p>
      </footer>
    </div>
  );
}
