import logging
from odoo import http
from odoo.addons.web.controllers.dataset import DataSet
from odoo.http import request
from odoo.models import check_method_name
from odoo.api import call_kw

_logger = logging.getLogger(__name__)

ROUTE_VERSION = '/v1'


class DataSet(DataSet):

    @http.route([ROUTE_VERSION + '/web/dataset/call_kw',
                 ROUTE_VERSION + '/web/dataset/call_kw/<path:path>'], type='json', auth="user",
                readonly=DataSet._call_kw_readonly)
    def call_method_kw(self, model, method, args, kwargs, path=None):
        token = request.httprequest.headers.get('Authorization', False)
        if not request.session.db:
            request.session.db = http.db_list()[0]
        if token:
            uid = request.env['res.users.apikeys']._check_credentials(scope='rpc', key=token)
            request.env.uid = uid
        check_method_name(method)
        return super().call_kw(request.env[model], method, args, kwargs)

    @http.route(ROUTE_VERSION + '/api/call/method', type='json', auth="public")
    def call_api_method(self, model, method, args, **kwargs):
        print('why no print', request.env[model], method)
        token = request.httprequest.headers.get('Authorization', False)
        if not request.session.db:
            request.session.db = http.db_list()[0]
        if token:
            print(token)
            uid = request.env['res.users.apikeys'].sudo()._check_credentials(scope='rpc', key=token)
            request.env.uid = uid
            print(uid)
        check_method_name(method)
        return call_kw(request.env[model], method, args, kwargs)
