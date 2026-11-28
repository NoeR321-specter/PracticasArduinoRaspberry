#include <Servo.h>

Servo servoMotor;
int POSICION;

void setup() {
  servoMotor.attach(9);
}

void loop() {
  POSICION = analogRead(A0);
  POSICION = POSICION/3;
  servoMotor.write(POSICION);
}