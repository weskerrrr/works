from rest_framework import viewsets, mixins, filters

from .authentication import ApiKeyUser
from .models import Category, HeritageItem
from .serializers import (
    CategorySerializer,
    HeritageItemListSerializer,
    HeritageItemDetailSerializer,
)


def _request_is_premium(request):
    """判定当前请求是否具备高级版权限（高级密钥或后台登录用户）。"""
    user = request.user
    if isinstance(user, ApiKeyUser):
        return user.is_premium
    # 通过 Session 登录的后台用户（如管理员）视为高级版
    return bool(getattr(user, 'is_staff', False))


class TierContextMixin:
    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['is_premium'] = _request_is_premium(self.request)
        return context


class CategoryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """非遗分类只读接口。"""
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class HeritageItemViewSet(TierContextMixin,
                          mixins.ListModelMixin,
                          mixins.RetrieveModelMixin,
                          viewsets.GenericViewSet):
    """非遗条目只读接口（仅暴露已发布数据，供采购方对接）。

    支持的查询参数：
      · search    关键词（名称/简介/描述）
      · category  类别 ID
      · level     级别（national/provincial/...）
      · region    地区（模糊匹配）
      · trainable 传 1 时仅返回含可商用且已授权资源的条目
    """
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'summary', 'description']
    ordering_fields = ['declare_year', 'updated_at', 'name']

    def get_queryset(self):
        qs = (
            HeritageItem.objects
            .filter(status=HeritageItem.Status.PUBLISHED)
            .select_related('category')
            .prefetch_related('assets', 'inheritors')
        )
        params = self.request.query_params
        if params.get('category'):
            qs = qs.filter(category_id=params['category'])
        if params.get('level'):
            qs = qs.filter(level=params['level'])
        if params.get('region'):
            qs = qs.filter(region__icontains=params['region'])
        # 仅高级版可按「可训练数据」过滤
        if (params.get('trainable') in ('1', 'true', 'on')
                and _request_is_premium(self.request)):
            qs = qs.filter(
                assets__license_type='commercial',
                assets__consent_status='authorized',
            ).distinct()
        return qs

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return HeritageItemDetailSerializer
        return HeritageItemListSerializer
