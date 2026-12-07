import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {
    "key": "target",
    "label": "目标力矩",
    "type": "number",
    "unit": "N·m",
    "min": 0.1,
    "max": 120,
    "step": 0.1
  },
  {
    "key": "upper",
    "label": "示教刻度上限",
    "type": "number",
    "unit": "N·m",
    "min": 0.1,
    "max": 150,
    "step": 0.1
  },
  {
    "key": "minimum",
    "label": "最短有效力臂",
    "type": "number",
    "unit": "mm",
    "min": 1,
    "max": 300,
    "step": 1
  }
]

export const scenarios: Scenario[] = [
  {
    "name": "常规力矩",
    "description": "按六十牛米刻度盘验证。",
    "values": {
      "target": 22,
      "upper": 60,
      "minimum": 70
    }
  },
  {
    "name": "低量程刻度",
    "description": "改用二十五牛米刻度盘。",
    "values": {
      "target": 22,
      "upper": 25,
      "minimum": 70
    }
  },
  {
    "name": "低目标试摆",
    "description": "用较小目标比较角度敏感性。",
    "values": {
      "target": 12,
      "upper": 60,
      "minimum": 155
    }
  }
]
