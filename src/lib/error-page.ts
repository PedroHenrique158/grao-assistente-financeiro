export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Esta página não abriu</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #0d0d0c; color: #f4f2ec; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-weight: 400; font-size: 1.6rem; margin: 0 0 0.5rem; }
      p { color: #a8a59c; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.7rem 1.4rem; border-radius: 99px; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #ffd35c; color: #17150d; }
      .secondary { background: none; color: #f4f2ec; border-color: #45433d; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Esta página não abriu</h1>
      <p>Algo deu errado do nosso lado. Seus dados continuam salvos.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Tentar de novo</button>
        <a class="secondary" href="/">Voltar ao início</a>
      </div>
    </div>
  </body>
</html>`;
}
