import { useRef } from 'react';

export default function AnexoImagem({ onEscolhida, desativado }) {
  const campo = useRef(null);

  function escolher(e) {
    const arquivo = e.target.files[0];
    e.target.value = ''; // permite escolher a mesma imagem de novo
    if (arquivo) onEscolhida(arquivo);
  }

  return (
    <>
      <input ref={campo} type="file" accept="image/*" hidden onChange={escolher} />
      <button
        type="button"
        className="anexo-btn"
        onClick={() => campo.current.click()}
        disabled={desativado}
        aria-label="Anexar imagem"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M21 16l-5-5-9 9" />
        </svg>
      </button>
    </>
  );
}
