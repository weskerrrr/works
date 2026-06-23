from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views
from .api import CategoryViewSet, HeritageItemViewSet

app_name = 'heritage'

router = DefaultRouter()
router.register('items', HeritageItemViewSet, basename='api-item')
router.register('categories', CategoryViewSet, basename='api-category')

urlpatterns = [
    path('', views.map_view, name='map'),
    path('items/', views.item_list, name='item_list'),
    path('item/<int:pk>/', views.item_detail, name='item_detail'),
    path('analysis/', views.corpus_analysis, name='analysis'),
    path('graph/', views.knowledge_graph, name='graph'),
    path('export/csv/', views.export_csv, name='export_csv'),
    path('export/jsonl/', views.export_jsonl, name='export_jsonl'),
    path('api/', include((router.urls, 'api'))),
]
