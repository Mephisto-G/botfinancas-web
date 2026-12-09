import { useEffect, useState } from 'react';
import Chart from 'react-apexcharts';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { reais, salarioDoMes, aReceber } from '../../supabase/functions/chat/logica.js';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

// ano atual no horário de São Paulo, o mesmo usado para gravar as compras
const anoAtual = () =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()));

export default function Graficos() {
  const [anoVigente] = useState(anoAtual);
  const [ano, setAno] = useState(anoVigente);
  const [totais, setTotais] = useState(null);
  const [salarios, setSalarios] = useState([]);
  const [contas, setContas] = useState([]);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    // o RLS já devolve só os dados do usuário logado
    Promise.all([
      supabase.from('totais_por_mes').select('mes, total'),
      supabase.from('salarios').select('mes, valor'),
      supabase.from('contas').select('pessoa, mes, total, pago'),
    ]).then((respostas) => {
      const falha = respostas.find((r) => r.error);
      if (falha) {
        console.error(falha.error);
        setErro(true);
        return;
      }
      const [t, s, c] = respostas.map((r) => r.data);
      setSalarios(s);
      setContas(c);
      setTotais(t);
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

  // quadros do mês atual (não mudam com o filtro de ano)
  const [hoje] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }));
  const mesAtual = `${hoje.slice(0, 7)}-01`;
  const salarioAtual = salarioDoMes(salarios, mesAtual);
  const gastoAtual = Number(totais?.find((t) => t.mes === mesAtual)?.total ?? 0);
  const receber = aReceber(contas, mesAtual);
  const sobra = salarioAtual === null ? null : (Math.round(salarioAtual * 100) - Math.round(gastoAtual * 100)) / 100;

  // salário vigente em cada mês do ano escolhido (vazio se nunca foi cadastrado)
  const linha = salarios.length
    ? MESES.map((_, i) => salarioDoMes(salarios, `${ano}-${String(i + 1).padStart(2, '0')}-01`))
    : null;

  const series = [];
  if (valores) {
    series.push({
      name: 'Gastos',
      type: 'column',
      // vermelho quando o gasto passa do salário
      data: valores.map((y, i) => ({ x: MESES[i], y, fillColor: linha && y > linha[i] ? '#e5484d' : '#2a9d8f' })),
    });
    if (linha) series.push({ name: 'Salário', type: 'line', data: linha.map((y, i) => ({ x: MESES[i], y })) });
  }

  function balao({ dataPointIndex: i }) {
    const linhas = [`<strong>${MESES[i]} ${ano}</strong>`, `Gastos: ${reais(valores[i])}`];
    if (linha) {
      const resto = (Math.round(linha[i] * 100) - Math.round(valores[i] * 100)) / 100;
      linhas.push(
        `Salário: ${reais(linha[i])}`,
        resto >= 0 ? `Sobra: ${reais(resto)}` : `Passou em ${reais(-resto)}`,
        `${Math.round((valores[i] / linha[i]) * 100)}% do salário`
      );
    }
    return `<div class="balao">${linhas.join('<br>')}</div>`;
  }

  const opcoes = {
    chart: { background: 'transparent', toolbar: { show: false }, zoom: { enabled: false } },
    theme: { mode: 'dark' },
    grid: { borderColor: '#333' },
    colors: ['#2a9d8f', '#f4c542'],
    stroke: { curve: 'stepline', width: [0, 3], dashArray: [0, 6] },
    plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: 'end', columnWidth: '60%' } },
    dataLabels: { enabled: false },
    xaxis: { type: 'category' },
    yaxis: {
      min: 0,
      // sem nenhum valor, evita um eixo com números repetidos
      max: !linha && valores?.every((v) => v === 0) ? 100 : undefined,
      labels: { formatter: (v) => reais(v) },
    },
    tooltip: { shared: true, intersect: false, custom: balao },
  };

  return (
    <main className="pagina">
      <h1>Gastos por mês em {ano}</h1>
      {erro && <p>Não foi possível carregar os dados.</p>}
      {!erro && !valores && <p>Carregando...</p>}
      {valores && (
        <>
          <section aria-label="Mês atual">
            <div className="quadros">
              <div><span>Salário</span><strong>{salarioAtual === null ? '—' : reais(salarioAtual)}</strong></div>
              <div><span>Gastos do mês</span><strong>{reais(gastoAtual)}</strong></div>
              <div className={sobra < 0 ? 'negativo' : ''}>
                <span>{sobra < 0 ? 'Faltam' : 'Sobra'}</span>
                <strong>{sobra === null ? '—' : reais(Math.abs(sobra))}</strong>
              </div>
            </div>
            {receber > 0 && <p>A receber de outras pessoas: <strong>{reais(receber)}</strong></p>}
            {salarioAtual === null && <p><Link to="/configuracoes">Cadastre seu salário</Link> para ver o balanço.</p>}
          </section>

          <label className="filtro-ano">
            Ano
            <select value={ano} onChange={(e) => setAno(Number(e.target.value))}>
              {anos.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <div>
            <Chart key={linha ? 'com' : 'sem'} type="line" height={360} options={opcoes} series={series} />
          </div>
        </>
      )}
    </main>
  );
}
