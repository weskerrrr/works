"""基于 API 密钥的 DRF 鉴权：采购方通过 X-API-Key 头访问。"""
from rest_framework import authentication, exceptions

from .models import ApiKey


class ApiKeyUser:
    """轻量级匿名用户包装，用于承载 API 密钥的级别信息。"""

    def __init__(self, api_key):
        self.api_key = api_key

    @property
    def is_authenticated(self):
        return True

    @property
    def is_premium(self):
        return self.api_key.is_premium

    def __str__(self):
        return str(self.api_key)


class ApiKeyAuthentication(authentication.BaseAuthentication):
    """读取 `X-API-Key` 请求头或 `api_key` 查询参数进行鉴权。"""

    def authenticate(self, request):
        raw_key = (
            request.META.get('HTTP_X_API_KEY')
            or request.query_params.get('api_key')
        )
        if not raw_key:
            return None  # 交由其它鉴权方式（如 Session）处理

        try:
            api_key = ApiKey.objects.get(key=raw_key, is_active=True)
        except ApiKey.DoesNotExist:
            raise exceptions.AuthenticationFailed('无效或已停用的 API 密钥。')

        return (ApiKeyUser(api_key), api_key)
