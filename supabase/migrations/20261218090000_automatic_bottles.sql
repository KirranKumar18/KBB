
-- Only future purchases generate bottles. Existing purchases and stock are untouched.
create or replace function private.kbb_automatic_bottles() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  source_name text; bottle_name text; bottle_id bigint; finished numeric;
  reason_key text := 'Automatic bottles from purchase #' || new.id;
  previous_types bigint[]; item_id bigint;
begin
  if current_setting('kbb.legacy_import', true) = 'on' then return new; end if;
  perform id from public.kbb_inventory_meta where id=1 for update;
  select array_agg(preform_type_id) into previous_types from public.stock_adjustments where reason=reason_key;
  if tg_op='UPDATE' and previous_types is null then return new; end if;
  select lower(name) into source_name from public.raw_materials where id=new.preform_type_id;
  bottle_name := case source_name
    when 'preform (7g)' then '300ml bottle'
    when 'preform (10g)' then '500ml bottle'
    when 'preform (16g)' then '1ltr bottle'
    when 'preform (28.5g)' then '2ltr bottle' else null end;
  delete from public.stock_adjustments where reason=reason_key;
  if bottle_name is not null and new.deleted_at is null then
    select id into bottle_id from public.raw_materials where lower(name)=bottle_name;
    if bottle_id is null then raise exception 'Finished bottle product is missing.'; end if;
    finished := floor(new.quantity * 99 / 100);
    if finished < 1 then raise exception 'Purchase must yield at least one bottle after 1%% wastage.'; end if;
    insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date)
      values (new.preform_type_id,new.product_name,-new.quantity,reason_key,new.date),
        (bottle_id,bottle_name,finished,reason_key,new.date);
  end if;
  if previous_types is not null then
    foreach item_id in array previous_types loop
      if private.kbb_stock(item_id)<0 then
        raise exception 'This purchase supplies bottles already sold. Correct sales or stock before changing it.';
      end if;
    end loop;
  end if;
  return new;
end $$;
revoke all on function private.kbb_automatic_bottles() from public,anon,authenticated;
create trigger kbb_purchase_automatic_bottles after insert or update on public.purchases
  for each row execute function private.kbb_automatic_bottles();

CREATE OR REPLACE FUNCTION private.kbb_mutate(request_id uuid, operation text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 role_name text:=private.kbb_role(); saved private.kbb_requests%rowtype;
 item public.raw_materials%rowtype; old_sale public.sales%rowtype; conv public.case_conversions%rowtype;
 entry jsonb; ids jsonb:='[]'; result jsonb; row_id bigint; item_id bigint;
 qty numeric; price numeric; delta numeric; pack integer; total numeric; cases numeric;
 preform_id bigint; cap_id bigint; label_id bigint; label_qty numeric; expected_preform text; reason_text text;
 material_map jsonb:='{}'; legacy jsonb; legacy_table text; source_row jsonb;
begin
 if auth.uid() is null or coalesce(role_name,'') not in ('boss','manager') then raise exception 'Sign in with a KB Beverages staff account.'; end if;
 if request_id is null or payload is null then raise exception 'A request ID and payload are required.'; end if;
 -- Serialize inventory mutations so two managers cannot sell the same remaining stock.
 perform pg_catalog.pg_advisory_xact_lock(728184091);
 select * into saved from private.kbb_requests where id=request_id;
 if found then
   if saved.actor<>auth.uid() or saved.operation<>operation or saved.payload<>payload then raise exception 'This request ID has already been used.'; end if;
   return jsonb_build_object('result',saved.result,'snapshot',private.kbb_snapshot());
 end if;
 if operation like 'purchase_%' or operation like 'material_%' or operation in ('legacy_import','staff_access') then
   if role_name<>'boss' then raise exception 'Only the owner can change purchases or inventory items.'; end if;
 end if;
 if operation in ('purchase_create','sale_create','purchase_update','sale_update','adjustment_create','conversion_create') then
   if coalesce(payload->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Choose a valid date.'; end if;
   perform (payload->>'date')::date;
 end if;
 if operation in ('purchase_create','sale_create') then
   if jsonb_typeof(payload->'entries')<>'array' or jsonb_array_length(payload->'entries')<1 then raise exception 'Add at least one item.'; end if;
   for entry in select value from jsonb_array_elements(payload->'entries') loop
     item_id:=(entry->>'preformTypeId')::bigint; qty:=(entry->>'quantity')::numeric; price:=(entry->>'rate')::numeric;
     select * into item from public.raw_materials where id=item_id and active;
     if not found then raise exception 'This inventory item is unavailable. Refresh and try again.'; end if;
     if operation='purchase_create' and item.name ~* '\mbottle\M' and item.name !~* '^label\M' then raise exception 'Purchases are for raw materials. Buy the corresponding preforms to add finished bottles automatically.'; end if;
     if qty is null or qty<=0 or price is null or price<0 or qty::text in ('NaN','Infinity') or price::text in ('NaN','Infinity') then raise exception 'Enter a valid quantity and price.'; end if;
     if operation='sale_create' then
       if qty<>trunc(qty) or price<=0 then raise exception 'Enter a whole bottle quantity and a positive price.'; end if;
       if qty>private.kbb_stock(item_id) then raise exception 'Insufficient stock. Another sale may have changed availability. Refresh and try again.'; end if;
       insert into public.sales(preform_type_id,product_name,quantity,rate,customer,date,notes)
       values(item_id,item.name,qty,price,coalesce(payload->>'customer',''),payload->>'date',coalesce(entry->>'notes',payload->>'notes','')) returning id into row_id;
     else
       insert into public.purchases(preform_type_id,product_name,quantity,rate,supplier,date,notes)
       values(item_id,item.name,qty,price,coalesce(payload->>'supplier',''),payload->>'date',coalesce(payload->>'notes','')) returning id into row_id;
     end if;
     ids:=ids||to_jsonb(row_id);
   end loop;
   result:=jsonb_build_object('ids',ids,'id',ids->0);
 elsif operation in ('purchase_update','sale_update') then
   item_id:=(payload->>'preformTypeId')::bigint; row_id:=(payload->>'id')::bigint;
   qty:=(payload->>'quantity')::numeric; price:=(payload->>'rate')::numeric;
   select * into item from public.raw_materials where id=item_id and active;
   if not found or qty is null or qty<=0 or price is null or price<0 or qty::text in ('NaN','Infinity') or price::text in ('NaN','Infinity') then raise exception 'Enter a valid item, quantity and price.'; end if;
   if operation='purchase_update' and item.name ~* '\mbottle\M' and item.name !~* '^label\M' then raise exception 'Purchases are for raw materials. Buy the corresponding preforms to add finished bottles automatically.'; end if;
   if operation='sale_update' then
     if qty<>trunc(qty) or price<=0 then raise exception 'Enter a whole bottle quantity and a positive price.'; end if;
     select * into old_sale from public.sales where id=row_id and deleted_at is null;
     if not found then raise exception 'This sale was already removed.'; end if;
     if qty>private.kbb_stock(item_id)+(case when old_sale.preform_type_id=item_id then old_sale.quantity else 0 end) then raise exception 'Insufficient stock for the updated sale.'; end if;
     update public.sales set preform_type_id=item_id,product_name=item.name,quantity=qty,rate=price,customer=coalesce(payload->>'customer',''),date=payload->>'date',notes=coalesce(payload->>'notes',''),updated_at=now() where id=row_id;
   else
     -- Reducing a purchase must not invalidate stock that has already been sold or converted.
     select preform_type_id,quantity into preform_id,total from public.purchases where id=row_id and deleted_at is null;
     if not found then raise exception 'This purchase was already removed.'; end if;
     if not exists(select 1 from public.stock_adjustments where reason='Automatic bottles from purchase #'||row_id) and private.kbb_stock(preform_id)-total+(case when preform_id=item_id then qty else 0 end)<0 then raise exception 'This purchase is needed for stock already used. Adjust the remaining stock instead.'; end if;
     update public.purchases set preform_type_id=item_id,product_name=item.name,quantity=qty,rate=price,supplier=coalesce(payload->>'supplier',''),date=payload->>'date',notes=coalesce(payload->>'notes',''),updated_at=now() where id=row_id;
   end if;
   result:=jsonb_build_object('id',row_id);
 elsif operation in ('purchase_delete','sale_delete') then
   row_id:=(payload->>'id')::bigint;
   if operation='purchase_delete' then
     select preform_type_id,quantity into item_id,qty from public.purchases where id=row_id and deleted_at is null;
     if found and not exists(select 1 from public.stock_adjustments where reason='Automatic bottles from purchase #'||row_id) and private.kbb_stock(item_id)-qty<0 then raise exception 'This purchase is needed for stock already used.'; end if;
     update public.purchases set deleted_at=now(),updated_at=now() where id=row_id and deleted_at is null;
   else update public.sales set deleted_at=now(),updated_at=now() where id=row_id and deleted_at is null;
   end if;
   result:=jsonb_build_object('id',row_id);
 elsif operation='adjustment_create' then
   item_id:=(payload->>'preformTypeId')::bigint; delta:=(payload->>'quantityDelta')::numeric;
   select * into item from public.raw_materials where id=item_id and active;
   if not found or delta is null or delta=0 or delta::text in ('NaN','Infinity','-Infinity') then raise exception 'Enter a valid item and stock adjustment.'; end if;
   if private.kbb_stock(item_id)+delta<0 then raise exception 'This adjustment would make stock negative.'; end if;
   insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date) values(item_id,item.name,delta,coalesce(payload->>'reason',''),payload->>'date') returning id into row_id;
   result:=jsonb_build_object('id',row_id);
 elsif operation='adjustment_delete' then
   row_id:=(payload->>'id')::bigint;
   select preform_type_id,quantity_delta,reason into item_id,delta,reason_text from public.stock_adjustments where id=row_id;
   if found and (reason_text like 'Automatic bottles from purchase #%' or reason_text like 'Case conversion:%' or reason_text like 'Reversed:%') then raise exception 'Reverse the case conversion instead.'; end if;
   if found and private.kbb_stock(item_id)-delta<0 then raise exception 'This adjustment is needed for stock already used.'; end if;
   delete from public.stock_adjustments where id=row_id;
   result:=jsonb_build_object('id',row_id);
 elsif operation='material_create' then
   if nullif(trim(payload->>'name'),'') is null then raise exception 'Enter an item name.'; end if;
   if coalesce((payload->>'lowStockThreshold')::numeric,500)<0 or coalesce((payload->>'conversionFactor')::numeric,1)<=0 then raise exception 'Use a non-negative stock threshold and a positive conversion factor.'; end if;
   if exists(select 1 from public.raw_materials where lower(name)=lower(trim(payload->>'name'))) then raise exception 'An item with this name already exists.'; end if;
   insert into public.raw_materials(name,unit_label,sort_order,low_stock_threshold,conversion_factor,conversion_unit_label)
   values(trim(payload->>'name'),coalesce(payload->>'unitLabel','units'),coalesce((select max(sort_order)+1 from public.raw_materials),1),coalesce((payload->>'lowStockThreshold')::numeric,500),coalesce((payload->>'conversionFactor')::numeric,1),coalesce(payload->>'conversionUnitLabel','units')) returning id into row_id;
   result:=jsonb_build_object('id',row_id);
 elsif operation='material_update' then
   row_id:=(payload->>'id')::bigint; entry:=payload->'updates';
   if entry ? 'name' and (nullif(trim(entry->>'name'),'') is null or exists(select 1 from public.raw_materials where id<>row_id and lower(name)=lower(trim(entry->>'name')))) then raise exception 'Enter a unique item name.'; end if;
   if coalesce((entry->>'low_stock_threshold')::numeric,0)<0 or coalesce((entry->>'conversion_factor')::numeric,1)<=0 then raise exception 'Check the stock threshold and conversion factor.'; end if;
   update public.raw_materials set name=coalesce(entry->>'name',name),unit_label=coalesce(entry->>'unit_label',unit_label),
     active=coalesce((entry->>'active')::integer::boolean,active),sort_order=coalesce((entry->>'sort_order')::integer,sort_order),
     low_stock_threshold=coalesce((entry->>'low_stock_threshold')::numeric,low_stock_threshold),
     conversion_factor=coalesce((entry->>'conversion_factor')::numeric,conversion_factor),conversion_unit_label=coalesce(entry->>'conversion_unit_label',conversion_unit_label) where id=row_id;
   if not found then raise exception 'This item no longer exists.'; end if;
   result:=jsonb_build_object('id',row_id);
 elsif operation='conversion_create' then
   raise exception 'Conversion has been replaced by automatic bottles after 1%% purchase wastage.';
   item_id:=(payload->>'bottleTypeId')::bigint; cases:=(payload->>'casesQuantity')::numeric;
   select * into item from public.raw_materials where id=item_id and active;
   if not found or cases is null or cases<=0 or cases<>trunc(cases) or cases::text in ('NaN','Infinity') then raise exception 'Choose a bottle and enter a whole number of cases.'; end if;
   select x.pack,x.preform into pack,expected_preform from (values ('300ml bottle',30,'Preform (7g)'),('500ml bottle',24,'Preform (10g)'),('1ltr bottle',12,'Preform (16g)'),('2ltr bottle',9,'Preform (28.5g)')) x(name,pack,preform) where x.name=item.name;
   if pack is null then raise exception 'This bottle size has no case configuration.'; end if;
   total:=cases*pack;
   select id into preform_id from public.raw_materials where name=expected_preform and active;
   select id into cap_id from public.raw_materials where name='Cap' and active;
   if preform_id is null or cap_id is null then raise exception 'Required preforms or caps are missing.'; end if;
   if private.kbb_stock(preform_id)<total or private.kbb_stock(cap_id)<total then raise exception 'Not enough preforms or caps for this conversion.'; end if;
   -- Labels are measured in kg and must use the explicitly calculated label quantity.
   label_id:=nullif(payload->>'labelTypeId','')::bigint; label_qty:=coalesce((payload->>'labelQuantity')::numeric,0);
   if label_qty<0 or label_qty::text in ('NaN','Infinity') then raise exception 'Invalid label quantity.'; end if;
   if label_qty>0 and (label_id is null or private.kbb_stock(label_id)<label_qty) then raise exception 'Not enough labels for this conversion.'; end if;
   if label_qty>0 and not exists(select 1 from public.raw_materials where id=label_id and name='Label ('||item.name||')' and active) then raise exception 'Choose the matching bottle label.'; end if;
   insert into public.case_conversions(bottle_type_id,bottle_name,cases_quantity,bottles_per_case,total_bottles,preform_type_id,preform_name,preform_quantity,cap_type_id,cap_name,cap_quantity,label_type_id,label_name,label_quantity,date,notes)
   values(item_id,item.name,cases,pack,total,preform_id,expected_preform,total,cap_id,'Cap',total,label_id,(select name from public.raw_materials where id=label_id),label_qty,payload->>'date',coalesce(payload->>'notes','')) returning id into row_id;
   reason_text:='Case conversion: #'||row_id||' ('||cases||' cs '||item.name||')';
   insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date)
   values(preform_id,expected_preform,-total,reason_text,payload->>'date'),(cap_id,'Cap',-total,reason_text,payload->>'date'),(item_id,item.name,total,reason_text,payload->>'date');
   if label_qty>0 then insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date) values(label_id,(select name from public.raw_materials where id=label_id),-label_qty,reason_text,payload->>'date'); end if;
   result:=jsonb_build_object('id',row_id);
 elsif operation='conversion_reverse' then
   row_id:=(payload->>'id')::bigint; select * into conv from public.case_conversions where id=row_id and deleted_at is null;
   if not found then raise exception 'This conversion was already reversed.'; end if;
   if private.kbb_stock(conv.bottle_type_id)<conv.total_bottles then raise exception 'Some bottles have already been sold. Restore the bottle stock before reversing.'; end if;
   update public.case_conversions set deleted_at=now() where id=row_id;
   reason_text:='Reversed: conversion #'||row_id;
   insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date)
   values(conv.preform_type_id,conv.preform_name,conv.preform_quantity,reason_text,conv.date),(conv.cap_type_id,conv.cap_name,conv.cap_quantity,reason_text,conv.date),(conv.bottle_type_id,conv.bottle_name,-conv.total_bottles,reason_text,conv.date);
   if conv.label_quantity>0 then insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date) values(conv.label_type_id,conv.label_name,conv.label_quantity,reason_text,conv.date); end if;
   result:=jsonb_build_object('id',row_id);
 elsif operation='staff_access' then
   update public.user_profiles set active=(payload->>'active')::boolean where id=(payload->>'userId')::uuid and role='manager';
   if not found then raise exception 'Only manager access can be changed here.'; end if;
   result:=jsonb_build_object('id',0);
 elsif operation='legacy_import' then
   perform set_config('kbb.legacy_import','on',true);
   -- Import one reviewed owner device into an empty shared ledger. Never merge ambiguous ledgers automatically.
   if exists(select 1 from public.purchases) or exists(select 1 from public.sales) or exists(select 1 from public.stock_adjustments) or exists(select 1 from public.case_conversions) then
     raise exception 'Shared inventory already has records. Export the device backup and review the records with the owner before combining them.';
   end if;
   legacy:=payload->'inventory';
   if jsonb_typeof(legacy->'preform_types')<>'array' then raise exception 'Invalid device inventory.'; end if;
   for source_row in select value from jsonb_array_elements(legacy->'preform_types') loop
     select id into item_id from public.raw_materials where lower(name)=lower(source_row->>'name') order by id limit 1;
     if item_id is null then
       insert into public.raw_materials(name,unit_label,active,sort_order,low_stock_threshold,conversion_factor,conversion_unit_label)
       values(source_row->>'name',source_row->>'unit_label',coalesce((source_row->>'active')::int,1)=1,coalesce((source_row->>'sort_order')::int,0),coalesce((source_row->>'low_stock_threshold')::numeric,500),coalesce((source_row->>'conversion_factor')::numeric,1),coalesce(source_row->>'conversion_unit_label','units')) returning id into item_id;
     end if;
     material_map:=material_map||jsonb_build_object(source_row->>'id',item_id);
   end loop;
   for source_row in select value from jsonb_array_elements(legacy->'purchases') loop
     insert into public.purchases(preform_type_id,product_name,quantity,rate,supplier,date,notes,created_at,updated_at,deleted_at)
     values((material_map->>(source_row->>'preform_type_id'))::bigint,'',(source_row->>'quantity')::numeric,(source_row->>'rate')::numeric,source_row->>'supplier',source_row->>'date',source_row->>'notes',(source_row->>'created_at')::timestamptz,(source_row->>'updated_at')::timestamptz,(source_row->>'deleted_at')::timestamptz);
   end loop;
   for source_row in select value from jsonb_array_elements(legacy->'sales') loop
     insert into public.sales(preform_type_id,product_name,quantity,rate,customer,date,notes,created_at,updated_at,deleted_at)
     values((material_map->>(source_row->>'preform_type_id'))::bigint,'',(source_row->>'quantity')::numeric,(source_row->>'rate')::numeric,source_row->>'customer',source_row->>'date',source_row->>'notes',(source_row->>'created_at')::timestamptz,(source_row->>'updated_at')::timestamptz,(source_row->>'deleted_at')::timestamptz);
   end loop;
   for source_row in select value from jsonb_array_elements(legacy->'stock_adjustments') loop
     insert into public.stock_adjustments(preform_type_id,product_name,quantity_delta,reason,date,created_at)
     values((material_map->>(source_row->>'preform_type_id'))::bigint,'',(source_row->>'quantity_delta')::numeric,source_row->>'reason',source_row->>'date',(source_row->>'created_at')::timestamptz);
   end loop;
   for source_row in select value from jsonb_array_elements(legacy->'case_conversions') loop
     insert into public.case_conversions(bottle_type_id,bottle_name,cases_quantity,bottles_per_case,total_bottles,preform_type_id,preform_name,preform_quantity,cap_type_id,cap_name,cap_quantity,label_type_id,label_name,label_quantity,date,notes,created_at,deleted_at)
     values((material_map->>(source_row->>'bottle_type_id'))::bigint,source_row->>'bottle_name',(source_row->>'cases_quantity')::numeric,(source_row->>'bottles_per_case')::integer,(source_row->>'total_bottles')::numeric,
       (material_map->>(source_row->>'preform_type_id'))::bigint,source_row->>'preform_name',(source_row->>'preform_quantity')::numeric,
       (material_map->>(source_row->>'cap_type_id'))::bigint,source_row->>'cap_name',(source_row->>'cap_quantity')::numeric,
       (material_map->>(source_row->>'label_type_id'))::bigint,source_row->>'label_name',coalesce((source_row->>'label_quantity')::numeric,0),source_row->>'date',source_row->>'notes',(source_row->>'created_at')::timestamptz,(source_row->>'deleted_at')::timestamptz);
   end loop;
   result:=jsonb_build_object('id',0);
 else raise exception 'Unknown inventory operation.';
 end if;
 update public.kbb_inventory_meta set revision=revision+1 where id=1;
 insert into private.kbb_requests(id,actor,operation,payload,result) values(request_id,auth.uid(),operation,payload,result);
 return jsonb_build_object('result',result,'snapshot',private.kbb_snapshot());
end $function$

