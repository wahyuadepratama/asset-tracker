/**
 * Draw percent + tiny name inside doughnut slices.
 * @type {import('chart.js').Plugin<'doughnut'>}
 */
export const donutInsideLabels = {
  id: 'donutInsideLabels',
  afterDatasetsDraw(chart) {
    const dataset = chart.data.datasets?.[0];
    if (!dataset) return;

    const meta = chart.getDatasetMeta(0);
    if (!meta?.data?.length || meta.hidden) return;

    const total = Number(
      dataset.data.reduce((sum, value) => Number(sum || 0) + Number(value || 0), 0)
    );
    if (total <= 0) return;

    const { ctx } = chart;
    meta.data.forEach((arc, index) => {
      const value = Number(dataset.data[index] || 0);
      const percent = (value / total) * 100;
      const props = typeof arc.getProps === 'function'
        ? arc.getProps(['x', 'y', 'startAngle', 'endAngle', 'innerRadius', 'outerRadius'], true)
        : null;
      const sliceAngle = props ? props.endAngle - props.startAngle : 0;
      if (percent < 4 || (sliceAngle && sliceAngle < 0.22)) return;

      let x;
      let y;
      if (props) {
        const angle = (props.startAngle + props.endAngle) / 2;
        const radius = (props.innerRadius + props.outerRadius) / 2;
        x = props.x + Math.cos(angle) * radius;
        y = props.y + Math.sin(angle) * radius;
      } else {
        const pos = arc.tooltipPosition(true);
        x = pos.x;
        y = pos.y;
      }
      const rawName = String(chart.data.labels?.[index] ?? '');
      const name = rawName.length > 12 ? `${rawName.slice(0, 11)}…` : rawName;
      const percentText = `${percent >= 10 ? percent.toFixed(0) : percent.toFixed(1)}%`;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.55)';
      ctx.shadowBlur = 3;
      ctx.font = '700 11px Inter, system-ui, sans-serif';
      ctx.fillText(percentText, x, y - 5);
      ctx.font = '500 7.5px Inter, system-ui, sans-serif';
      ctx.shadowBlur = 2;
      ctx.fillText(`(${name})`, x, y + 7);
      ctx.restore();
    });
  }
};
