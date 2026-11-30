<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnulacionCobro extends Model
{
    protected $table = 'anulaciones_cobro';
    public $timestamps = false;
    protected $fillable = ['cobro_id', 'usuario_id', 'motivo', 'fecha_hora'];
    protected function casts(): array { return ['fecha_hora' => 'datetime']; }

    public function cobro(): BelongsTo { return $this->belongsTo(Cobro::class, 'cobro_id'); }
    public function usuario(): BelongsTo { return $this->belongsTo(User::class, 'usuario_id'); }
}
