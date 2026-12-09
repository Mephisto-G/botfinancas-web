import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import InstalarApp from './components/InstalarApp';
import Ajuda from './pages/Ajuda';
import Chat from './pages/Chat';
import Configuracoes from './pages/Configuracoes';
import Graficos from './pages/Graficos';
import Login from './pages/Login';

export default function App() {
  const [sessao, setSessao] = useState(undefined);

  useEffect(() => {
    // dispara já com a sessão salva e depois a cada login/logout
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (sessao === undefined) return null;
  if (!sessao) return <Login />;

  // key: ao trocar de usuário, o histórico do chat é zerado
  return <Logado key={sessao.user.id} />;
}

function Logado() {
  // fica aqui em cima para a conversa não sumir ao abrir os gráficos
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState('');
  const [nome, setNome] = useState('');

  useEffect(() => {
    supabase.from('perfil').select('nome').maybeSingle()
      .then(({ data }) => setNome(data?.nome ?? ''));
  }, []);
  const navegar = useNavigate();

  // vindo da Ajuda: abre o chat com o exemplo preenchido, sem enviar
  function usarExemplo(exemplo) {
    setTexto(exemplo);
    navegar('/');
  }

  return (
    <>
      <nav>
        <NavLink to="/">Chat</NavLink>
        <NavLink to="/graficos">Gráficos</NavLink>
        <NavLink to="/ajuda">Ajuda</NavLink>
        <InstalarApp />
        <NavLink to="/configuracoes" className="engrenagem" aria-label="Configurações" title="Configurações">⚙︎</NavLink>
        <button type="button" className="sair" onClick={() => supabase.auth.signOut()}>Sair</button>
      </nav>
      <Routes>
        <Route path="/" element={
          <Chat mensagens={mensagens} setMensagens={setMensagens} texto={texto} setTexto={setTexto} nome={nome} />
        } />
        <Route path="/configuracoes" element={<Configuracoes nome={nome} onNome={setNome} />} />
        <Route path="/ajuda" element={<Ajuda onExemplo={usarExemplo} />} />
        <Route path="/graficos" element={<Graficos />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
