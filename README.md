This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Запустите локальный API и Next.js в двух терминалах:

```bash
npm run local-api
```

```bash
npm run dev
```

Локальный API использует SQLite без доступа к MySQL. При первом запуске он создаёт `.local-api/db.sqlite` и тестового администратора. Для входа в [личный кабинет](http://localhost:5500/lk) используйте `dev-admin` в качестве логина и пароля. Новые пользователи, изменения прав и метаданные проектов сохраняются между запусками. Файлы проектов хранятся в `.local-api/project/`.

Сайт открывается на [порту 5500](http://localhost:5500), API по умолчанию слушает `127.0.0.1:4001`. PM2 в production запускает API с MySQL.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
