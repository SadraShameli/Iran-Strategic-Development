local SEPARATOR = { pandoc.Space(), pandoc.Str('/'), pandoc.Space() }

local function pieces_of(block, pieces)
  if block.t == 'Para' or block.t == 'Plain' or block.t == 'Header' then
    table.insert(pieces, block.content)
  elseif block.t == 'LineBlock' then
    for _, line in ipairs(block.content) do
      table.insert(pieces, line)
    end
  elseif block.t == 'BulletList' or block.t == 'OrderedList' then
    for _, item in ipairs(block.content) do
      for _, inner in ipairs(item) do
        pieces_of(inner, pieces)
      end
    end
  elseif block.t == 'BlockQuote' or block.t == 'Div' then
    for _, inner in ipairs(block.content) do
      pieces_of(inner, pieces)
    end
  else
    table.insert(pieces, pandoc.utils.blocks_to_inlines({ block }))
  end
end

local function is_simple(contents)
  return #contents == 0
    or (#contents == 1 and (contents[1].t == 'Plain' or contents[1].t == 'Para'))
end

local function flatten_cell(cell)
  if is_simple(cell.contents) then
    return cell
  end
  local pieces = {}
  for _, block in ipairs(cell.contents) do
    pieces_of(block, pieces)
  end
  local joined = pandoc.Inlines({})
  for _, piece in ipairs(pieces) do
    if #piece > 0 then
      if #joined > 0 then
        joined:extend(SEPARATOR)
      end
      joined:extend(piece)
    end
  end
  cell.contents = { pandoc.Plain(joined) }
  return cell
end

local function flatten_rows(rows)
  for _, row in ipairs(rows) do
    for index, cell in ipairs(row.cells) do
      row.cells[index] = flatten_cell(cell)
    end
  end
end

function Table(tbl)
  flatten_rows(tbl.head.rows)
  for _, body in ipairs(tbl.bodies) do
    flatten_rows(body.head)
    flatten_rows(body.body)
  end
  flatten_rows(tbl.foot.rows)
  return tbl
end
