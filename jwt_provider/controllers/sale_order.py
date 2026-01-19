from odoo import http
from odoo.http import request
import json
from ..validator import validator
from ..jwt_http import jwt_http
from odoo.exceptions import ValidationError, AccessError


class SaleOrder(http.Controller):

    @http.route('/api/order/update', auth='public', csrf=False, cors='*', methods=['Post'])
    def update_order(self):
        http_method, body, headers, token = jwt_http.parse_request()
        result = validator.verify_token(token)
        if not result['status']:
            return jwt_http.errcode(code=result['code'], message=result['message'])
        raw_body_data = http.request.httprequest.data
        my_json = raw_body_data.decode('utf8').replace("'", '"')
        my_json = bytes(my_json, "utf-8").decode("unicode_escape").encode("latin1")  # convert to bytes
        my_json = my_json.decode('utf-8').replace('b"', '"').replace('" ', "' ")  # decode bytes
        data = json.loads(my_json)
        order_lines = data['order_lines']
        try:
            revision_id = request.env['sale.order.revision'].sudo().search(
                [('order_id', '=', int(data['order_id'])), ('user_id', '=', request.env.uid)])
            if not revision_id:
                request.env['sale.order.revision'].sudo().create({'order_id': int(data['order_id']),
                                                                  'user_id': request.env.uid,
                                                                  'name': data['name'],
                                                                  'spreadsheet_id': data['spreadsheet_id']})
            for line in order_lines:
                order_line = request.env['sale.order.line'].sudo().search(
                    [('order_id', '=', data['order_id']), ('product_id.name', '=', line['product'])])
                if not order_line:
                    product_id = request.env['product.product'].sudo().search([('name', '=', line['product'])], limit=1)
                    if product_id:
                        order_line.sudo().create({'product_id': product_id.id, 'product_uom': product_id.uom_id.id,
                                                  'name': line['name'], 'product_uom_qty': line['quantity'],
                                                  'price_unit': line['price_unit'], 'order_id': data['order_id']})
                else:
                    order_line.sudo().write({'name': line['name'],
                                             'product_uom_qty': line['quantity'],
                                             'price_unit': line['price_unit']})
            # request.env['bus.bus'].sudo().sendone('jwt_listener', {'message': 'Something changed!'}) close for a moment for longpolling
            return jwt_http.response(message='Success', data={})
        except ValidationError as e:
            return jwt_http.errcode(code=400, message=e.name if e.name else str(e))
        except AccessError as e:
            return jwt_http.errcode(code=403, message=e.name if e.name else str(e))
        except ValueError as e:
            return jwt_http.errcode(code=400, message=str(e))
