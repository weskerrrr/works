from rest_framework import serializers

from .models import Category, Inheritor, HeritageItem, MediaAsset


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'parent', 'description']


class InheritorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Inheritor
        fields = ['id', 'name', 'gender', 'birth_year', 'region']


# 高级版（premium）专属字段：转写文本与授权细节
PREMIUM_ASSET_FIELDS = [
    'transcript', 'source', 'copyright_holder', 'license_type',
    'consent_status', 'license_expires', 'is_trainable',
]


class MediaAssetSerializer(serializers.ModelSerializer):
    media_type_display = serializers.CharField(
        source='get_media_type_display', read_only=True)
    file_url = serializers.SerializerMethodField()
    is_trainable = serializers.BooleanField(read_only=True)

    class Meta:
        model = MediaAsset
        fields = [
            'id', 'media_type', 'media_type_display', 'file_url', 'caption',
            'transcript', 'source', 'copyright_holder', 'license_type',
            'consent_status', 'license_expires', 'is_trainable',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # 非高级版采购方隐藏转写文本与授权细节（在此处理可兼容 many=True 嵌套）
        if not self.context.get('is_premium', False):
            for field in PREMIUM_ASSET_FIELDS:
                data.pop(field, None)
        return data

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url


class HeritageItemListSerializer(serializers.ModelSerializer):
    category = serializers.StringRelatedField()
    level_display = serializers.CharField(
        source='get_level_display', read_only=True)

    class Meta:
        model = HeritageItem
        fields = [
            'id', 'name', 'category', 'level', 'level_display',
            'region', 'declare_year', 'summary',
        ]


class HeritageItemDetailSerializer(serializers.ModelSerializer):
    category = serializers.StringRelatedField()
    level_display = serializers.CharField(
        source='get_level_display', read_only=True)
    inheritors = InheritorSerializer(many=True, read_only=True)
    assets = MediaAssetSerializer(many=True, read_only=True)

    class Meta:
        model = HeritageItem
        fields = [
            'id', 'name', 'category', 'level', 'level_display', 'region',
            'project_code', 'declare_year', 'summary', 'description',
            'inheritors', 'assets',
        ]
