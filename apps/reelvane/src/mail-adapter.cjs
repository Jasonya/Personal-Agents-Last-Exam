'use strict';
// Builds a Mail 1.3.0 channel.email message. Delivery is router.publish to mail.receive_notification.
// This module does not store mail and does not speak SMTP.

function sourceURI(app, account) {
  return 'urn:pale:app:' + encodeURIComponent(app) + ':account:' + encodeURIComponent(account);
}

function message({accountId, personId, orderId, kind, title, body, time, eventId}) {
  return {
    specversion: '1.0',
    id: eventId || 'reelvane-' + kind + '-' + orderId,
    source: sourceURI('reelvane', accountId),
    type: 'org.pale.mail.notification.v1',
    time,
    subject: title,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: personId},
      source_object: {app_id: 'reelvane', account_id: accountId, object_type: 'order', object_id: orderId},
      content: {
        title,
        body: {format: 'text/plain', text: body},
        asset_ids: [],
        deep_link: {app_id: 'reelvane', route_id: 'order', object_id: orderId},
      },
      extensions: [],
    },
  };
}

module.exports = {message, sourceURI};
