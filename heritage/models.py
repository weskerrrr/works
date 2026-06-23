import secrets

from django.db import models


def _generate_api_key():
    return secrets.token_urlsafe(32)


class ApiKey(models.Model):
    """采购方 API 访问密钥，支持分级访问。

    · basic   仅可浏览条目元数据，不含转写文本与授权细节，不可筛选可训练数据
    · premium 可访问完整数据（含转写、授权信息），可按 trainable 过滤导出
    """

    class Tier(models.TextChoices):
        BASIC = 'basic', '基础版'
        PREMIUM = 'premium', '高级版'

    name = models.CharField('采购方名称', max_length=200)
    key = models.CharField('密钥', max_length=64, unique=True,
                           default=_generate_api_key, editable=False)
    tier = models.CharField('访问级别', max_length=20,
                            choices=Tier.choices, default=Tier.BASIC)
    is_active = models.BooleanField('启用', default=True)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = 'API 密钥'
        verbose_name_plural = 'API 密钥'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name}（{self.get_tier_display()}）'

    @property
    def is_premium(self):
        return self.tier == self.Tier.PREMIUM


class Category(models.Model):
    """非遗分类体系。预置十大类别，支持自引用形成层级。"""

    name = models.CharField('类别名称', max_length=100, unique=True)
    parent = models.ForeignKey(
        'self', verbose_name='上级类别', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='children',
    )
    description = models.TextField('类别说明', blank=True)
    order = models.PositiveIntegerField('排序', default=0)

    class Meta:
        verbose_name = '分类'
        verbose_name_plural = '分类'
        ordering = ['order', 'id']

    def __str__(self):
        if self.parent:
            return f'{self.parent.name} / {self.name}'
        return self.name


class Inheritor(models.Model):
    """传承人。"""

    name = models.CharField('姓名', max_length=100)
    gender = models.CharField('性别', max_length=10, blank=True)
    birth_year = models.IntegerField('出生年份', null=True, blank=True)
    region = models.CharField('所在地区', max_length=200, blank=True)
    biography = models.TextField('简介', blank=True)
    # 训练数据合规：传承人对个人信息/肖像的授权状态
    consent_given = models.BooleanField('已获本人授权', default=False)

    class Meta:
        verbose_name = '传承人'
        verbose_name_plural = '传承人'
        ordering = ['name']

    def __str__(self):
        return self.name


class HeritageItem(models.Model):
    """非遗条目（语料库的核心实体）。"""

    class Level(models.TextChoices):
        NATIONAL = 'national', '国家级'
        PROVINCIAL = 'provincial', '省级'
        MUNICIPAL = 'municipal', '市级'
        COUNTY = 'county', '县级'
        OTHER = 'other', '其他'

    class Status(models.TextChoices):
        DRAFT = 'draft', '草稿'
        REVIEW = 'review', '待审核'
        PUBLISHED = 'published', '已发布'

    name = models.CharField('项目名称', max_length=200)
    category = models.ForeignKey(
        Category, verbose_name='所属类别', on_delete=models.PROTECT,
        related_name='items',
    )
    level = models.CharField(
        '保护级别', max_length=20, choices=Level.choices, default=Level.OTHER,
    )
    region = models.CharField('申报地区', max_length=200, blank=True)
    project_code = models.CharField('项目编号', max_length=100, blank=True)
    declare_year = models.IntegerField('申报/列入年份', null=True, blank=True)
    inheritors = models.ManyToManyField(
        Inheritor, verbose_name='传承人', blank=True, related_name='items',
    )
    summary = models.CharField('一句话简介', max_length=500, blank=True)
    description = models.TextField('详细介绍', blank=True)

    status = models.CharField(
        '状态', max_length=20, choices=Status.choices, default=Status.DRAFT,
    )
    created_at = models.DateTimeField('创建时间', auto_now_add=True)
    updated_at = models.DateTimeField('更新时间', auto_now=True)

    class Meta:
        verbose_name = '非遗条目'
        verbose_name_plural = '非遗条目'
        ordering = ['-updated_at']

    def __str__(self):
        return self.name


class MediaAsset(models.Model):
    """多模态资源（图片/音频/视频/文本），附授权与标注信息。"""

    class MediaType(models.TextChoices):
        IMAGE = 'image', '图片'
        AUDIO = 'audio', '音频'
        VIDEO = 'video', '视频'
        TEXT = 'text', '文本'

    class LicenseType(models.TextChoices):
        COMMERCIAL = 'commercial', '可商用（含 AI 训练）'
        RESEARCH = 'research', '仅限研究'
        INTERNAL = 'internal', '仅内部存档'
        UNKNOWN = 'unknown', '待确认'

    class ConsentStatus(models.TextChoices):
        AUTHORIZED = 'authorized', '已授权'
        PENDING = 'pending', '待授权'
        REJECTED = 'rejected', '未授权'

    item = models.ForeignKey(
        HeritageItem, verbose_name='所属条目', on_delete=models.CASCADE,
        related_name='assets',
    )
    media_type = models.CharField(
        '资源类型', max_length=20, choices=MediaType.choices,
    )
    file = models.FileField('文件', upload_to='assets/%Y/%m/', blank=True)
    caption = models.CharField('说明/标题', max_length=500, blank=True)
    # 训练数据关键字段：音频转写、视频字幕、图片描述等
    transcript = models.TextField('转写/字幕/图文描述', blank=True)

    # —— 授权与版权元数据（对外授权 AI 训练数据的核心）——
    source = models.CharField('来源', max_length=300, blank=True)
    copyright_holder = models.CharField('版权方', max_length=300, blank=True)
    license_type = models.CharField(
        '许可类型', max_length=20, choices=LicenseType.choices,
        default=LicenseType.UNKNOWN,
    )
    consent_status = models.CharField(
        '授权状态', max_length=20, choices=ConsentStatus.choices,
        default=ConsentStatus.PENDING,
    )
    license_expires = models.DateField('授权有效期至', null=True, blank=True)

    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = '多模态资源'
        verbose_name_plural = '多模态资源'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.item.name} - {self.get_media_type_display()}'

    @property
    def is_trainable(self):
        """是否可用于 AI 训练授权：需可商用且已授权。"""
        return (
            self.license_type == self.LicenseType.COMMERCIAL
            and self.consent_status == self.ConsentStatus.AUTHORIZED
        )
