import { useEffect, useState } from 'react';
import Chart from 'react-apexcharts';
import { supabase } from '../lib/supabase';
import { reais } from '../../supabase/functions/chat/logica.js';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

// ano atual no horário de São Paulo, o mesmo usado para gravar as compras
const anoAtual = () =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()));

export default function Graficos() {
  const [anoVigente] = useState(anoAtual);
  const [ano, setAno] = useState(anoVigente);
  const [totais, setTotais] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    // busca todos os meses de uma vez; o RLS já devolve só os do usuário logado
    supabase
      .from('totais_por_mes')
      .select('mes, total')
      .then(({ data, error }) => {
        if (error) {
          console.error(error);
          setErro(true);
          return;
        }
        setTotais(data);
      });
  }, []);

  // anos que existem nas compras, mais o vigente (que é o padrão), do mais novo ao mais antigo
  const anos = [...new Set([anoVigente, ...(totais ?? []).map((t) => Number(t.mes.slice(0, 4)))])]
    .sort((a, b) => b - a);

  // começa com os 12 meses zerados e preenche os que têm gasto no ano escolhido
  let valores = null;
  if (totais) {
    valores = Array(12).fill(0);
    for (const { mes, total } of totais) {
      if (Number(mes.slice(0, 4)) === ano) valores[Number(mes.slice(5, 7)) - 1] = Number(total);
    }
  }

  const opcoes = {
    chart: { background: 'transparent', toolbar: { show: false }, zoom: { enabled: false } },
    theme: { mode: 'dark' },
    grid: { borderColor: '#333' },
    plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: 'end', columnWidth: '60%' } },
    dataLabels: { enabled: false },
    xaxis: { categories: MESES },
    yaxis: {
      min: 0,
      // sem nenhum gasto, evita um eixo com valores repetidos
      max: valores?.every((v) => v === 0) ? 100 : undefined,
      labels: { formatter: (v) => reais(v) },
    },
    tooltip: { y: { formatter: (v) => reais(v) } },
  };

  return (
    <main className="pagina">
      <h1>Gastos por mês em {ano}</h1>
      {erro && <p>Não foi possível carregar os dados.</p>}
      {!erro && !valores && <p>Carregando...</p>}
      {valores && (
        <>
          <label className="filtro-ano">
            Ano
            <select value={ano} onChange={(e) => setAno(Number(e.target.value))}>
              {anos.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <Chart type="bar" height={360} options={opcoes} series={[{ name: 'Gastos', data: valores }]} />
        </>
      )}
    </main>
  );
}
