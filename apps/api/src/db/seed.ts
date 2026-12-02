import argon2 from 'argon2'
import { env } from '../config.js'
import { db, pool } from './client.js'
import {
  comments,
  favorites,
  places,
  reviewImages,
  reviews,
  tasteMarks,
  users,
} from './schema.js'

const userIds = {
  admin: '10000000-0000-4000-8000-000000000001',
  xiaohang: '10000000-0000-4000-8000-000000000002',
  wuliu: '10000000-0000-4000-8000-000000000003',
  acha: '10000000-0000-4000-8000-000000000004',
} as const

const placeIds = {
  louwailou: '20000000-0000-4000-8000-000000000001',
  zhiweiguan: '20000000-0000-4000-8000-000000000002',
  kuiyuanguan: '20000000-0000-4000-8000-000000000003',
  xinfeng: '20000000-0000-4000-8000-000000000004',
  fanglaoda: '20000000-0000-4000-8000-000000000005',
  juying: '20000000-0000-4000-8000-000000000006',
  youbu: '20000000-0000-4000-8000-000000000007',
  baomei: '20000000-0000-4000-8000-000000000008',
  hupanju: '20000000-0000-4000-8000-000000000009',
  qingteng: '20000000-0000-4000-8000-000000000010',
  bajiaobei: '20000000-0000-4000-8000-000000000011',
  songhu: '20000000-0000-4000-8000-000000000012',
  huanniu: '20000000-0000-4000-8000-000000000013',
  keshami: '20000000-0000-4000-8000-000000000014',
} as const

const reviewIds = {
  r1: '30000000-0000-4000-8000-000000000001',
  r2: '30000000-0000-4000-8000-000000000002',
  r3: '30000000-0000-4000-8000-000000000003',
  r4: '30000000-0000-4000-8000-000000000004',
  r5: '30000000-0000-4000-8000-000000000005',
  r6: '30000000-0000-4000-8000-000000000006',
  r7: '30000000-0000-4000-8000-000000000007',
  r8: '30000000-0000-4000-8000-000000000008',
  r9: '30000000-0000-4000-8000-000000000009',
  r10: '30000000-0000-4000-8000-000000000010',
} as const

function point(longitude: number, latitude: number) {
  return { x: longitude, y: latitude }
}

const seedUsers = [
  {
    id: userIds.admin,
    email: env.seedAdminEmail.toLowerCase(),
    password: env.seedAdminPassword,
    displayName: '地图管理员',
    role: 'admin' as const,
  },
  {
    id: userIds.xiaohang,
    email: 'xiaohang@example.com',
    password: 'hangzhou123',
    displayName: '小杭',
    role: 'user' as const,
  },
  {
    id: userIds.wuliu,
    email: 'wuliu@example.com',
    password: 'hangzhou123',
    displayName: '五柳',
    role: 'user' as const,
  },
  {
    id: userIds.acha,
    email: 'acha@example.com',
    password: 'hangzhou123',
    displayName: '阿茶',
    role: 'user' as const,
  },
]

const seedPlaces = [
  {
    id: placeIds.louwailou,
    name: '楼外楼（孤山路店）',
    category: 'restaurant' as const,
    address: '西湖区孤山路30号',
    description: '西湖边的老牌杭帮菜，西湖醋鱼、东坡肉和龙井虾仁是常见选择。',
    longitude: 120.1439,
    latitude: 30.2551,
  },
  {
    id: placeIds.zhiweiguan,
    name: '知味观·味庄',
    category: 'restaurant' as const,
    address: '西湖区杨公堤10号',
    description: '园林式杭帮菜餐厅，适合带外地朋友体验杭州味道。',
    longitude: 120.1337,
    latitude: 30.2467,
  },
  {
    id: placeIds.kuiyuanguan,
    name: '奎元馆（解放路总店）',
    category: 'snack' as const,
    address: '上城区解放路154号',
    description: '杭州老字号面馆，虾爆鳝面和片儿川是招牌。',
    longitude: 120.1708,
    latitude: 30.2521,
  },
  {
    id: placeIds.xinfeng,
    name: '新丰小吃（延安路店）',
    category: 'snack' as const,
    address: '上城区延安路',
    description: '杭州人的日常小吃店，包子、馄饨和牛肉粉丝汤价格亲民。',
    longitude: 120.1637,
    latitude: 30.2581,
  },
  {
    id: placeIds.fanglaoda,
    name: '方老大面',
    category: 'snack' as const,
    address: '上城区望江路',
    description: '排队型面馆，拌川锅气足，适合爱吃浓油赤酱的人。',
    longitude: 120.1798,
    latitude: 30.2376,
  },
  {
    id: placeIds.juying,
    name: '菊英面店',
    category: 'snack' as const,
    address: '上城区秋涛路',
    description: '老杭州面馆，片儿川和拌川都很有本地烟火气。',
    longitude: 120.1842,
    latitude: 30.2333,
  },
  {
    id: placeIds.youbu,
    name: '游埠豆浆（中山南路店）',
    category: 'snack' as const,
    address: '上城区中山南路',
    description: '兰溪风味早餐，豆浆、油条、肉沉子和烧饼适合周末早起。',
    longitude: 120.1694,
    latitude: 30.2357,
  },
  {
    id: placeIds.baomei,
    name: '宝美点心',
    category: 'snack' as const,
    address: '上城区城头巷',
    description: '巷子里的杭州点心铺，煎包和葱包桧是很多人的早餐记忆。',
    longitude: 120.1721,
    latitude: 30.2468,
  },
  {
    id: placeIds.hupanju,
    name: '湖畔居茶楼（湖滨店）',
    category: 'cafe' as const,
    address: '西湖区圣塘景区',
    description: '临湖喝茶吃点心，适合走累后坐下来慢慢看西湖。',
    longitude: 120.1544,
    latitude: 30.2571,
  },
  {
    id: placeIds.qingteng,
    name: '青藤茶馆（南山路店）',
    category: 'cafe' as const,
    address: '西湖区南山路278号',
    description: '杭州老牌茶馆，自助茶点丰富，适合朋友聊天坐一下午。',
    longitude: 120.1532,
    latitude: 30.2461,
  },
  {
    id: placeIds.bajiaobei,
    name: '八角杯咖啡（中山中路店）',
    category: 'cafe' as const,
    address: '上城区中山中路',
    description: '藏在老街区里的社区咖啡店，适合逛河坊街时歇脚。',
    longitude: 120.1694,
    latitude: 30.2451,
  },
  {
    id: placeIds.songhu,
    name: '南宋胡记（河坊街店）',
    category: 'dessert' as const,
    address: '上城区河坊街',
    description: '杭州传统糕点铺，定胜糕、龙井茶酥和桂花糕适合当伴手礼。',
    longitude: 120.1698,
    latitude: 30.2415,
  },
  {
    id: placeIds.huanniu,
    name: '欢牛蛋糕屋（凤起路店）',
    category: 'dessert' as const,
    address: '拱墅区凤起路',
    description: '杭州本地烘焙品牌，奶油蛋糕和芋泥类甜点人气较高。',
    longitude: 120.1652,
    latitude: 30.2662,
  },
  {
    id: placeIds.keshami,
    name: '可莎蜜兒（湖滨店）',
    category: 'dessert' as const,
    address: '上城区湖滨商圈',
    description: '面包、蛋糕和咖啡都有，适合逛街途中简单休息。',
    longitude: 120.1612,
    latitude: 30.2558,
  },
]

const seedReviews = [
  {
    id: reviewIds.r1,
    placeId: placeIds.louwailou,
    userId: userIds.xiaohang,
    rating: 4,
    content: '龙井虾仁清清爽爽，东坡肉很酥。窗边位置看西湖很舒服，游客多，饭点要早点去。',
    avgPrice: 160,
    dishes: ['龙井虾仁', '东坡肉'],
  },
  {
    id: reviewIds.r2,
    placeId: placeIds.zhiweiguan,
    userId: userIds.wuliu,
    rating: 5,
    content: '带父母来吃很合适，环境安静，菜量比预期大。推荐叫花鸡和桂花糖藕。',
    avgPrice: 150,
    dishes: ['叫花鸡', '桂花糖藕'],
  },
  {
    id: reviewIds.r3,
    placeId: placeIds.kuiyuanguan,
    userId: userIds.acha,
    rating: 4,
    content: '虾爆鳝面汤头浓，面条有嚼劲。老店环境比较传统，翻台挺快。',
    avgPrice: 45,
    dishes: ['虾爆鳝面'],
  },
  {
    id: reviewIds.r4,
    placeId: placeIds.xinfeng,
    userId: userIds.xiaohang,
    rating: 4,
    content: '牛肉粉丝汤加小笼包，二十多块就能吃很饱，工作日早餐很稳。',
    avgPrice: 22,
    dishes: ['牛肉粉丝汤', '小笼包'],
  },
  {
    id: reviewIds.r5,
    placeId: placeIds.fanglaoda,
    userId: userIds.wuliu,
    rating: 5,
    content: '拌川锅气很足，腰花处理得干净。排队确实久，建议避开正饭点。',
    avgPrice: 42,
    dishes: ['腰花拌川'],
  },
  {
    id: reviewIds.r6,
    placeId: placeIds.juying,
    userId: userIds.acha,
    rating: 4,
    content: '片儿川笋片和雪菜都很鲜，面量足。店里座位不多，拼桌很常见。',
    avgPrice: 35,
    dishes: ['片儿川'],
  },
  {
    id: reviewIds.r7,
    placeId: placeIds.youbu,
    userId: userIds.xiaohang,
    rating: 5,
    content: '周末九点去已经要排队。肉沉子比想象中好吃，豆浆是小时候那种味道。',
    avgPrice: 25,
    dishes: ['肉沉子', '咸豆浆'],
  },
  {
    id: reviewIds.r8,
    placeId: placeIds.hupanju,
    userId: userIds.wuliu,
    rating: 4,
    content: '位置太适合走累后休息了。龙井和茶点都不错，价格主要买的是湖景。',
    avgPrice: 120,
    dishes: ['龙井茶', '藕粉'],
  },
  {
    id: reviewIds.r9,
    placeId: placeIds.qingteng,
    userId: userIds.acha,
    rating: 4,
    content: '自助茶点选择多，聊天坐一下午很舒服。晚上人不少，最好提前订位。',
    avgPrice: 100,
    dishes: ['桂花糕'],
  },
  {
    id: reviewIds.r10,
    placeId: placeIds.songhu,
    userId: userIds.xiaohang,
    rating: 4,
    content: '定胜糕颜值高，桂花糕不会太甜。适合买来送朋友，现做口味更好。',
    avgPrice: 30,
    dishes: ['定胜糕', '桂花糕'],
  },
]

const imageUrls = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80',
]

async function main() {
  const userRows = await Promise.all(
    seedUsers.map(async (user) => ({
      id: user.id,
      email: user.email,
      passwordHash: await argon2.hash(user.password, { type: argon2.argon2id }),
      displayName: user.displayName,
      role: user.role,
    })),
  )

  await db.transaction(async (tx) => {
    await tx.insert(users).values(userRows).onConflictDoNothing()

    await tx
      .insert(places)
      .values(
        seedPlaces.map((place) => ({
          ...place,
          source: 'seed' as const,
          status: 'published' as const,
          createdBy: userIds.admin,
          location: point(place.longitude, place.latitude),
        })),
      )
      .onConflictDoNothing()

    await tx
      .insert(reviews)
      .values(
        seedReviews.map((review) => ({
          id: review.id,
          placeId: review.placeId,
          userId: review.userId,
          rating: review.rating,
          content: review.content,
          avgPrice: review.avgPrice,
          recommendedDishes: review.dishes,
          status: 'published' as const,
        })),
      )
      .onConflictDoNothing()

    await tx
      .insert(reviewImages)
      .values(
        seedReviews.map((review, index) => ({
          reviewId: review.id,
          storageKey: `seed/food-${index + 1}.jpg`,
          publicUrl: imageUrls[index % imageUrls.length]!,
          sortOrder: 0,
          status: 'published' as const,
        })),
      )
      .onConflictDoNothing()

    await tx
      .insert(comments)
      .values([
        {
          placeId: placeIds.fanglaoda,
          userId: userIds.acha,
          content: '上次十点半去排了四十分钟，但拌川值得。',
          status: 'published' as const,
        },
        {
          placeId: placeIds.youbu,
          userId: userIds.wuliu,
          content: '咸豆浆一定要加辣油和油条，很香。',
          status: 'published' as const,
        },
        {
          placeId: placeIds.hupanju,
          userId: userIds.xiaohang,
          content: '下午四点左右光线最好，湖面很出片。',
          status: 'published' as const,
        },
      ])
      .onConflictDoNothing()

    await tx
      .insert(favorites)
      .values([
        { userId: userIds.xiaohang, placeId: placeIds.kuiyuanguan },
        { userId: userIds.xiaohang, placeId: placeIds.youbu },
        { userId: userIds.wuliu, placeId: placeIds.louwailou },
        { userId: userIds.acha, placeId: placeIds.songhu },
      ])
      .onConflictDoNothing()
    await tx
      .insert(tasteMarks)
      .values([
        {
          userId: userIds.xiaohang,
          placeId: placeIds.fanglaoda,
          feeling: 'worth_trip',
          tasteTags: ['锅气', '香'],
          memory: '加班后吃到一口滚烫的拌川，整个人都被拉回杭州。',
          visibility: 'public',
          status: 'published',
        },
        {
          userId: userIds.xiaohang,
          placeId: placeIds.youbu,
          feeling: 'revisit',
          tasteTags: ['烟火气', '鲜'],
          memory: '周末早起排队买豆浆，是杭州清晨最具体的样子。',
          visibility: 'public',
          status: 'published',
        },
        {
          userId: userIds.xiaohang,
          placeId: placeIds.hupanju,
          feeling: 'inner_circle',
          tasteTags: ['清淡', '香'],
          memory: '只带外地朋友来，坐一下午看湖面发呆。',
          visibility: 'private',
          status: 'published',
        },
        {
          userId: userIds.wuliu,
          placeId: placeIds.louwailou,
          feeling: 'worth_trip',
          tasteTags: ['鲜', '偏甜'],
          memory: '游客很多，但一桌杭帮菜端上来还是很像记忆里的杭州。',
          visibility: 'public',
          status: 'published',
        },
        {
          userId: userIds.wuliu,
          placeId: placeIds.zhiweiguan,
          feeling: 'inner_circle',
          tasteTags: ['清淡', '香'],
          memory: '带父母吃饭不会出错，园林里慢慢吃很舒服。',
          visibility: 'public',
          status: 'published',
        },
        {
          userId: userIds.acha,
          placeId: placeIds.juying,
          feeling: 'revisit',
          tasteTags: ['锅气', '鲜'],
          memory: '片儿川是我的日常安全牌，想不到吃什么就来。',
          visibility: 'public',
          status: 'published',
        },
        {
          userId: userIds.acha,
          placeId: placeIds.qingteng,
          feeling: 'inner_circle',
          tasteTags: ['糯', '偏甜'],
          memory: '适合和熟人坐很久，茶点比聊天更让人记得。',
          visibility: 'public',
          status: 'published',
        },
      ])
      .onConflictDoNothing()
  })

  const count = await db.select({ id: places.id }).from(places)
  console.log(`Seed complete: ${count.length} places available`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
