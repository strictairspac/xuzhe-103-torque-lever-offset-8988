import type { Item, Parameters, Result } from '../core/types'
import { numberLabel as format } from '../core/workspace'

export function evaluate(items: Item[], parameters: Parameters): Result {
  const target = Number(parameters.target)
  const upper = Number(parameters.upper)
  const minimum = Number(parameters.minimum)
  const rows = items.map(item => {
    const arm = Number(item.values.arm)
    const angle = Number(item.values.angle) * Math.PI / 180
    const effective = arm + Number(item.values.extension) * Math.cos(angle)
    const error = 100 * (effective / arm - 1)
    const setting = effective < minimum ? null : target * arm / effective
    return { item, effective, error, setting, over: setting === null || setting > upper }
  })
  const blocked = rows.filter(row => row.over).length
  return {
    headline: !rows.length ? '等待夹柄装配记录' : blocked ? '部分设置超出演示条件' : '所选装配均有可用刻度',
    summary: `本轮目标为 ${format(target)} N·m。应用于施力垂直于基准手柄的课堂演示，先核对装配方向和刻度范围。`,
    metrics: [
      { label: '可用刻度', value: `${rows.length - blocked} / ${rows.length}`, detail: '满足最短有效力臂和刻度上限' },
      { label: '未补偿最大偏差', value: `${format(Math.max(0, ...rows.map(row => Math.abs(row.error))))}%`, detail: '按原刻度施力时的最大绝对偏差' },
      { label: '刻度上限', value: `${format(upper)} N·m`, detail: '本轮示教刻度盘' },
    ],
    findings: rows.map(row => ({
      id: row.item.id, title: row.item.name, tone: row.over ? 'warn' : 'good',
      value: row.setting === null ? '无可用设定' : `${format(row.setting)} N·m`,
      detail: `有效力臂 ${format(row.effective)} mm，未补偿偏差 ${format(row.error)}%。${row.setting === null ? '力臂过短或方向反转。' : row.over ? '建议值超出刻度盘。' : ''}`,
    })),
    plot: { title: '建议设定与刻度上限', unit: 'N·m', variant: 'bars',
      marks: rows.flatMap(row => row.setting === null ? [] : [{ label: row.item.name, value: row.setting, limit: upper }]) },
  }
}
