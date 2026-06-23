from django.contrib import admin
from django.utils.html import format_html

from .models import ApiKey, Category, Inheritor, HeritageItem, MediaAsset


@admin.register(ApiKey)
class ApiKeyAdmin(admin.ModelAdmin):
    list_display = ('name', 'tier', 'key', 'is_active', 'created_at')
    list_filter = ('tier', 'is_active')
    search_fields = ('name', 'key')
    readonly_fields = ('key', 'created_at')


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'parent', 'order')
    list_editable = ('order',)
    search_fields = ('name',)


@admin.register(Inheritor)
class InheritorAdmin(admin.ModelAdmin):
    list_display = ('name', 'gender', 'birth_year', 'region', 'consent_given')
    list_filter = ('consent_given', 'gender')
    search_fields = ('name', 'region')


class MediaAssetInline(admin.StackedInline):
    model = MediaAsset
    extra = 1
    fields = (
        'media_type', 'file', 'caption', 'transcript',
        ('source', 'copyright_holder'),
        ('license_type', 'consent_status', 'license_expires'),
    )


@admin.register(HeritageItem)
class HeritageItemAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'category', 'level', 'region', 'declare_year',
        'status_badge', 'asset_count', 'updated_at',
    )
    list_filter = ('status', 'level', 'category')
    search_fields = ('name', 'region', 'summary', 'description', 'project_code')
    filter_horizontal = ('inheritors',)
    inlines = [MediaAssetInline]
    date_hierarchy = 'updated_at'
    actions = ['mark_review', 'mark_published', 'mark_draft']

    fieldsets = (
        ('基本信息', {
            'fields': (
                'name', 'category', 'level', 'region',
                'project_code', 'declare_year', 'inheritors',
            )
        }),
        ('内容', {'fields': ('summary', 'description')}),
        ('审核', {'fields': ('status',)}),
    )

    @admin.display(description='状态')
    def status_badge(self, obj):
        colors = {'draft': '#999', 'review': '#e08e0b', 'published': '#2e7d32'}
        return format_html(
            '<span style="color:#fff;background:{};padding:2px 8px;'
            'border-radius:4px;">{}</span>',
            colors.get(obj.status, '#999'), obj.get_status_display(),
        )

    @admin.display(description='资源数')
    def asset_count(self, obj):
        return obj.assets.count()

    @admin.action(description='标记为：待审核')
    def mark_review(self, request, queryset):
        queryset.update(status=HeritageItem.Status.REVIEW)

    @admin.action(description='标记为：已发布')
    def mark_published(self, request, queryset):
        queryset.update(status=HeritageItem.Status.PUBLISHED)

    @admin.action(description='标记为：草稿')
    def mark_draft(self, request, queryset):
        queryset.update(status=HeritageItem.Status.DRAFT)


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = (
        'item', 'media_type', 'license_type', 'consent_status',
        'is_trainable', 'created_at',
    )
    list_filter = ('media_type', 'license_type', 'consent_status')
    search_fields = ('item__name', 'caption', 'transcript', 'copyright_holder')


admin.site.site_header = '非遗多模态语料库 · 管理后台'
admin.site.site_title = '非遗语料库'
admin.site.index_title = '数据管理'
