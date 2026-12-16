import React from 'react';
import Icon from '../web/WebIcon';

type Props = { title: string; detail: string; value: string; caption?: string; onPress: () => void; onDelete?: () => void };

export default function RecordRow({ title, detail, value, caption, onPress, onDelete }: Props) {
  return <div className="kb-record"><button className="kb-record-main" onClick={onPress} aria-label={'Open ' + title + ', ' + detail}>
    <strong>{title}</strong><small>{detail}</small><span className="kb-record-value"><strong>{value}</strong>{caption && <small>{caption}</small>}</span>
  </button>{onDelete ? <button className="kb-icon" aria-label={'Delete ' + title} onClick={onDelete}><Icon name="trash-can-outline" size={18} /></button> : <Icon name="chevron-right" size={18} style={{ marginRight: 16 }} />}</div>;
}
