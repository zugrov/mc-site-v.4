require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const express = require('express');

const leadRouter = require('./routes/lead');
const bitrixWebhookRouter = require('./routes/bitrixWebhook');
const telegramClickRouter = require('./routes/telegramClick');
const telegramWebhookRouter = require('./routes/telegramWebhook');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '32kb' }));

app.use('/api/internal', bitrixWebhookRouter);
app.use('/api', telegramClickRouter);
app.use('/api', telegramWebhookRouter);
app.use('/api', leadRouter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed' || (err.status === 400 && err instanceof SyntaxError)) {
    return res.status(400).json({
      status: 'error',
      message: 'Некорректный JSON в теле запроса',
    });
  }

  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      status: 'error',
      message: 'Тело запроса слишком большое',
    });
  }

  console.error(err);
  return res.status(500).json({
    status: 'error',
    message: 'Не получилось отправить заявку. Повторите попытку через 10 минут — или напишите нам напрямую в Telegram: https://t.me/maxima_com',
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3011;
  app.listen(port, '127.0.0.1', () => {
    console.log(`Lead API listening on 127.0.0.1:${port}`);
  });
}

module.exports = app;
