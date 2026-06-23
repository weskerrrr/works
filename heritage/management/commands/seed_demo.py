from django.core.management.base import BaseCommand

from heritage.models import (
    ApiKey, Category, Inheritor, HeritageItem, MediaAsset,
)

TEN_CATEGORIES = [
    '民间文学', '传统音乐', '传统舞蹈', '传统戏剧', '曲艺',
    '传统体育、游艺与杂技', '传统美术', '传统技艺', '传统医药', '民俗',
]


class Command(BaseCommand):
    help = '初始化非遗十大类别，并写入少量示例条目（可重复执行，幂等）。'

    def handle(self, *args, **options):
        cats = {}
        for i, name in enumerate(TEN_CATEGORIES):
            cat, _ = Category.objects.get_or_create(name=name, defaults={'order': i})
            cats[name] = cat
        self.stdout.write(self.style.SUCCESS(f'已确保 {len(cats)} 个类别存在'))

        # 演示用 API 密钥（basic / premium）
        for name, tier in [('演示采购方-基础版', ApiKey.Tier.BASIC),
                           ('演示采购方-高级版', ApiKey.Tier.PREMIUM)]:
            key, created = ApiKey.objects.get_or_create(
                name=name, defaults={'tier': tier})
            if created:
                self.stdout.write(f'  API 密钥[{key.get_tier_display()}]：{key.key}')

        if HeritageItem.objects.exists():
            self.stdout.write('已存在条目，跳过示例数据写入。')
            return

        inheritor = Inheritor.objects.create(
            name='示例传承人', region='江苏省南京市', consent_given=True,
            biography='示例数据，用于演示传承人字段。',
        )

        item1 = HeritageItem.objects.create(
            name='南京剪纸', category=cats['传统美术'],
            level=HeritageItem.Level.NATIONAL, region='江苏省南京市',
            declare_year=2006, project_code='Ⅶ-16',
            summary='以线条流畅、寓意吉祥著称的传统剪纸技艺。',
            description='南京剪纸是流传于南京地区的民间剪纸艺术，构图饱满、'
                        '花中有花、题中有题，常用于节庆与婚俗装饰。',
            status=HeritageItem.Status.PUBLISHED,
        )
        item1.inheritors.add(inheritor)
        MediaAsset.objects.create(
            item=item1, media_type=MediaAsset.MediaType.TEXT,
            caption='技艺简介', transcript='南京剪纸的代表纹样包括花卉、瑞兽等……',
            source='示例', copyright_holder='示例机构',
            license_type=MediaAsset.LicenseType.COMMERCIAL,
            consent_status=MediaAsset.ConsentStatus.AUTHORIZED,
        )

        item2 = HeritageItem.objects.create(
            name='昆曲', category=cats['传统戏剧'],
            level=HeritageItem.Level.NATIONAL, region='江苏省苏州市',
            declare_year=2006, project_code='Ⅳ-1',
            summary='被誉为“百戏之祖”的古老剧种。',
            description='昆曲发源于元末明初的昆山一带，唱腔婉转，'
                        '2001 年被联合国教科文组织列入人类口头和非物质遗产代表作。',
            status=HeritageItem.Status.PUBLISHED,
        )
        MediaAsset.objects.create(
            item=item2, media_type=MediaAsset.MediaType.AUDIO,
            caption='唱段示例', transcript='（示例转写文本）原来姹紫嫣红开遍……',
            source='示例', copyright_holder='示例机构',
            license_type=MediaAsset.LicenseType.RESEARCH,
            consent_status=MediaAsset.ConsentStatus.PENDING,
        )

        self.stdout.write(self.style.SUCCESS('已写入 2 条示例条目。'))
