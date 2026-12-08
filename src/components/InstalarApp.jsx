import { useEffect, useState } from 'react';

// O navegador avisa uma vez só, às vezes antes do login, então guardamos fora do componente
let convite = null;
const ouvintes = new Set();
const guardar = (valor) => {
  convite = valor;
  ouvintes.forEach((avisar) => avisar(valor));
};

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  guardar(e);
});
window.addEventListener('appinstalled', () => guardar(null));

export default function InstalarApp() {
  const [disponivel, setDisponivel] = useState(convite);

  useEffect(() => {
    ouvintes.add(setDisponivel);
    setDisponivel(convite);
    return () => ouvintes.delete(setDisponivel);
  }, []);

  // some se já estiver instalado ou se o navegador não oferecer a instalação
  if (!disponivel) return null;

  async function instalar() {
    await disponivel.prompt();
    guardar(null); // o convite só pode ser usado uma vez
  }

  return <button type="button" onClick={instalar}>Instalar app</button>;
}
