import logging
from odoo import http, _
from odoo.http import request
from odoo.addons.auth_signup.controllers.main import AuthSignupHome
from datetime import datetime, timedelta

_logger = logging.getLogger(__name__)

ROUTE_VERSION = "/v1"  # Adjust according to your API version


class Auth(AuthSignupHome):

    @http.route(ROUTE_VERSION + '/api/token', type='json', auth='none', csrf=False, cors="*")
    def get_token(self, **kw):
        login = kw.get('login')
        password = kw.get('password')
        data = {"uid": False, "status": False, "message": _("Login Failed.")}
        # Fix condition to check if both username and password are provided
        if not login or not password:
            return data
        try:
            credential = {'login': login, 'password': password, 'type': 'password'}
            response = request.session.authenticate(request.session.db, credential)
            if not response.get('uid'):
                return data
            token = request.env['res.users.apikeys']._generate("rpc", login, datetime.today()+timedelta(days=5))
            # user_record.partner_id.sudo().write({'token': token})  # Store the token in the user model
            return {
                "uid": response.get('uid'),
                "token": token,  # Return token to the client
                "status": True,
                "message": _("Login Successfully."),
            }

        except Exception as e:
            _logger.warning(f"Login error: {e}")
            return data
