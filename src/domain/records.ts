import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {
    "key": "arm",
    "label": "基准力臂",
    "type": "number",
    "unit": "mm",
    "min": 30,
    "max": 1000,
    "step": 1
  },
  {
    "key": "extension",
    "label": "延长柄中心距",
    "type": "number",
    "unit": "mm",
    "min": 0,
    "max": 500,
    "step": 1
  },
  {
    "key": "angle",
    "label": "与基准轴夹角",
    "type": "number",
    "unit": "°",
    "min": -180,
    "max": 180,
    "step": 1
  }
]

export const seedRecords: Item[] = [
  {
    "id": "103-1",
    "name": "直列延长",
    "group": "长柄工位",
    "note": "延长柄朝外。",
    "values": {
      "arm": 280,
      "extension": 65,
      "angle": 0
    }
  },
  {
    "id": "103-2",
    "name": "直角接头",
    "group": "长柄工位",
    "note": "偏置大致垂直。",
    "values": {
      "arm": 280,
      "extension": 65,
      "angle": 90
    }
  },
  {
    "id": "103-3",
    "name": "反向内扣",
    "group": "长柄工位",
    "note": "延长件朝向把手。",
    "values": {
      "arm": 280,
      "extension": 65,
      "angle": 180
    }
  },
  {
    "id": "103-4",
    "name": "斜接卡座",
    "group": "短柄工位",
    "note": "专作投影演示。",
    "values": {
      "arm": 180,
      "extension": 52,
      "angle": 45
    }
  },
  {
    "id": "103-5",
    "name": "短柄基准",
    "group": "短柄工位",
    "note": "只连接方头。",
    "values": {
      "arm": 180,
      "extension": 0,
      "angle": 0
    }
  },
  {
    "id": "103-6",
    "name": "侧向折柄",
    "group": "短柄工位",
    "note": "手柄错位便于读刻度。",
    "values": {
      "arm": 185,
      "extension": 80,
      "angle": 135
    }
  }
]
